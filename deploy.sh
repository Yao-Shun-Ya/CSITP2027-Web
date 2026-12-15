#!/usr/bin/env bash
# 部署脚本（仅服务器使用）。
#
# 设计取舍：不做「就地覆盖」，而是把每次发布放进独立目录再切软链。
# 出问题时回滚只需要改一个软链，不需要重新构建，也不会留下半新半旧的文件。
#
# 用法：
#   ./deploy.sh              # 部署当前 origin/main
#   ./deploy.sh --rollback   # 回滚到当前 release 之前的那个可用发布
#
# 关于 PM2 语义（E-3，按 pm2 7.1.4 源码核对）：
#   - `pm2 reload <name>` 只按进程表里已保存的 pm_exec_path / pm_cwd 重启，不读 ecosystem；
#   - `pm2 startOrReload <ecosystem>` / `pm2 start <ecosystem>` 在应用已存在时会走
#     `_startJson()` → `_operate()` → `Utility.extendExtraConfig()`：只把新 ecosystem 的
#     `cwd`、`args` 等字段合并进 pm2_env，而 ForkMode 真正用来 spawn 的是
#     `pm2_env.pm_cwd` 与 `pm2_env.pm_exec_path`（lib/God/ForkMode.js）。这两个字段只在
#     `startApps()` → `Common.resolveAppAttributes()` → `prepareAppConf()`（即「新建进程」）
#     时计算，所以对已存在的进程，startOrReload 仍会跑旧 release 的 next 与旧 cwd。
#   - 因此本脚本在切软链后执行 `pm2 delete` + `pm2 start current/ecosystem.config.cjs`
#     （让 PM2 重新解析 cwd / pm_exec_path），并在健康检查里比对 `/api/health` 的
#     `release` 字段是否等于本次 release；不一致或超时 → 自动回滚软链并重启旧 release。
#
# 其它约束：
#   - `shared/.env.local` 的 DATABASE_PATH / DB_BACKUP_DIR 必须是绝对路径且不在 releases/ 下，
#     否则拒绝发布（相对路径会让每个 release 各建一个空库，旧数据随旧 release 被清理）。
#   - 失败的新 release（数据库迁移失败或健康检查失败）会改名为 `<release>.failed` 保留现场；
#     它不计入保留数量、不被清理，也不会被 `--rollback` 选为回滚目标。

set -euo pipefail

APP_NAME="csitp2027-web"
RELEASES_DIR="/opt/csitp2027/releases"
CURRENT_LINK="/opt/csitp2027/current"
SHARED_DIR="/opt/csitp2027/shared"
KEEP_RELEASES=5
HEALTH_URL="http://127.0.0.1:3000/api/health"

log() { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }

require_pm2() {
	if ! command -v pm2 >/dev/null 2>&1; then
		log "未找到 pm2；本脚本只能在已安装 pm2 的服务器上执行（本地验证见 docs/LOCAL_VERIFY.md）"
		exit 1
	fi
}

# 从 shared/.env.local 读取一个键（取最后一条赋值；去掉 CR、首尾空白、成对引号与行尾注释）。
read_env_value() {
	local key="$1" file="$2" line value
	line="$(grep -E "^[[:space:]]*(export[[:space:]]+)?${key}[[:space:]]*=" "${file}" | tail -n 1 || true)"
	value="${line#*=}"
	value="${value%$'\r'}"
	value="$(printf '%s' "${value}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/[[:space:]]#.*$//')"
	if [[ "${value}" == \"*\" && "${value}" == *\" ]]; then
		value="${value:1:${#value}-2}"
	fi
	if [[ "${value}" == \'*\' && "${value}" == *\' ]]; then
		value="${value:1:${#value}-2}"
	fi
	printf '%s' "${value}"
}

# 发布前环境预检：防「每个 release 一个新空库」的数据陷阱（E-3 附带项）。
preflight_env() {
	local env_file="${SHARED_DIR}/.env.local"
	if [[ ! -f "${env_file}" ]]; then
		log "缺少 ${env_file}，请先按 docs/DEPLOY.md 配置"
		exit 1
	fi

	local db_path backup_dir trust_proxy
	db_path="$(read_env_value DATABASE_PATH "${env_file}")"
	backup_dir="$(read_env_value DB_BACKUP_DIR "${env_file}")"
	trust_proxy="$(read_env_value TRUST_PROXY "${env_file}")"

	if [[ -z "${db_path}" || "${db_path}" != /* ]]; then
		log "拒绝发布：DATABASE_PATH 必须是绝对路径（当前：'${db_path:-未设置}'）。"
		log "相对路径会让每个 release 各自新建空库、旧数据留在旧 release 里被清理；请在 ${env_file} 设为 /var/lib/csitp2027/csitp2027.db 这类固定路径。"
		exit 1
	fi
	if [[ "${db_path}" == "${RELEASES_DIR}"/* || "${db_path}" == "${CURRENT_LINK}"/* ]]; then
		log "拒绝发布：DATABASE_PATH 不能放在 releases/ 或 current/ 下（当前：${db_path}）。"
		exit 1
	fi
	if [[ -z "${backup_dir}" || "${backup_dir}" != /* ]]; then
		log "拒绝发布：DB_BACKUP_DIR 必须是绝对路径（当前：'${backup_dir:-未设置}'）。"
		log "请在 ${env_file} 设为 /var/lib/csitp2027/backups 这类固定路径，否则备份会落在 release 里随清理丢失。"
		exit 1
	fi
	if [[ "${backup_dir}" == "${RELEASES_DIR}"/* || "${backup_dir}" == "${CURRENT_LINK}"/* ]]; then
		log "拒绝发布：DB_BACKUP_DIR 不能放在 releases/ 或 current/ 下（当前：${backup_dir}）。"
		exit 1
	fi

	case "${trust_proxy}" in
	1 | true | TRUE | yes | on) ;;
	*)
		log "警告：TRUST_PROXY 未设为 1。生产在 Caddy 后应设 TRUST_PROXY=1，否则所有访客共用同一限流桶（见 docs/DEPLOY.md 第三节）。"
		;;
	esac

	log "环境预检通过：DATABASE_PATH=${db_path} DB_BACKUP_DIR=${backup_dir} TRUST_PROXY=${trust_proxy:-未设置}"
}

health_body() {
	curl -sS --max-time 5 "${HEALTH_URL}" 2>/dev/null | head -c 600 || true
}

# 健康检查必须同时满足：HTTP 2xx（curl -f 对 503 失败）、status=ok、db=ok、
# dbWritable=true、且 release 精确等于期望的 release 路径。
# 只比 HTTP 200 时，旧进程还活着就会「假通过」——这正是 E-3 的根因之一。
release_healthy() {
	local expected="$1" body
	body="$(curl -fsS --max-time 5 "${HEALTH_URL}" 2>/dev/null)" || return 1
	[[ -n "${body}" ]] || return 1
	printf '%s' "${body}" | EXPECTED_RELEASE="${expected}" node -e '
		let raw = "";
		process.stdin.on("data", (chunk) => { raw += chunk; });
		process.stdin.on("end", () => {
			try {
				const health = JSON.parse(raw);
				const ok =
					health.status === "ok" &&
					health.db === "ok" &&
					health.dbWritable === true &&
					health.release === process.env.EXPECTED_RELEASE;
				process.exit(ok ? 0 : 1);
			} catch {
				process.exit(1);
			}
		});
	'
}

wait_for_health() {
	local expected="$1" attempt
	for attempt in $(seq 1 20); do
		if release_healthy "${expected}"; then
			return 0
		fi
		sleep 3
	done
	return 1
}

# 用「删除 + 新建」让 PM2 重新解析 ecosystem 的 cwd / pm_exec_path（详见文件头）。
# 仅当 app 不存在时才会走 prepareAppConf；所以必须先 delete（首次发布 delete 失败可忽略）。
start_release() {
	local release="$1"

	cd "${CURRENT_LINK}" || return 1

	# 首次发布没有同名进程，pm2 delete 返回非零属正常；真正的启动失败由下方 pm2 start 暴露。
	pm2 delete "${APP_NAME}" >/dev/null 2>&1 || true
	APP_RELEASE="${release}" pm2 start "${CURRENT_LINK}/ecosystem.config.cjs" --update-env
}

# 把 current 切到 target、重启并验证健康；成功则持久化 pm2 进程表。
rollback_to() {
	local target="$1"

	log "回滚到 ${target}"
	ln -sfn "${target}" "${CURRENT_LINK}"
	if ! start_release "${target}"; then
		log "回滚时 pm2 start 失败"
	fi

	if wait_for_health "${target}"; then
		pm2 save >/dev/null 2>&1 || log "警告：pm2 save 失败，请手动执行以持久化进程表"
		log "回滚完成，健康检查通过（release=${target}）"
		return 0
	fi

	log "回滚后健康检查仍失败；最后健康响应：$(health_body)"
	return 1
}

# 手动回滚：回到「当前 release 之前」的那一版。
#
# 选择规则：在 releases/<时间戳>/ 里排除 current 当前指向与 *.failed，取
# **时间戳严格早于当前 release** 的最近一个。不能取「第二新」或「mtime 最新」：
# - 发布失败并自动回滚后，current 可能指向旧版本，而 releases/ 里还留着比它新的
#   历史版本（甚至刚失败后改名的 .failed）；此时「第二新」会把 --rollback 变成
#   向前跳回旧版本/失败版本，而不是回滚；
# - 目录 mtime 会随文件增删变化，时间戳目录名（YYYYMMDD-HHMMSS）才是发布顺序。
# 若当前已是最早的 release，则明确报「没有更早的可回滚发布」。
rollback() {
	require_pm2

	local current_target current_base previous dir base
	current_target="$(readlink -f "${CURRENT_LINK}" 2>/dev/null || true)"
	if [[ -z "${current_target}" ]]; then
		log "current 软链不存在或无法解析（${CURRENT_LINK}），没有可回滚的当前发布"
		exit 1
	fi
	current_base="$(basename "${current_target}")"

	previous=""
	while IFS= read -r dir; do
		dir="${dir%/}"
		[[ -z "${dir}" ]] && continue
		base="$(basename "${dir}")"
		# 失败现场（<release>.failed）不是可运行发布：永远不参与回滚选择。
		# 仅按「早于当前」过滤不够：发布失败后又成功发布新版时，.failed 会落在
		# 当前 release 与上一个可用 release 之间，--rollback 会误把它当「上一版」。
		if [[ "${base}" == *.failed ]]; then
			continue
		fi
		# 只考虑严格早于当前 release 的目录；比当前新的（旧版本/失败残留）不参与回滚。
		if [[ "${base}" > "${current_base}" || "${base}" == "${current_base}" ]]; then
			continue
		fi
		previous="${dir}"
		break
	done < <(ls -1dt "${RELEASES_DIR}"/[0-9]*/ 2>/dev/null || true)

	if [[ -z "${previous}" ]]; then
		log "没有比当前 release（${current_base}）更早的可回滚发布"
		exit 1
	fi

	if ! rollback_to "${previous}"; then
		exit 1
	fi
}

deploy() {
	require_pm2
	preflight_env

	local stamp release previous=""
	stamp="$(date '+%Y%m%d-%H%M%S')"
	release="${RELEASES_DIR}/${stamp}"

	if [[ -e "${release}" ]]; then
		log "发布目录已存在：${release}（同一秒内重复发布？）"
		exit 1
	fi

	# 切换前记录 current 的真实指向：健康检查失败时回到它，而不是按 mtime 猜。
	if [[ -L "${CURRENT_LINK}" ]]; then
		previous="$(readlink -f "${CURRENT_LINK}" 2>/dev/null || true)"
	fi

	log "准备发布目录 ${release}"
	mkdir -p "${release}" "${SHARED_DIR}"

	# 仓库内容进发布目录；数据库与环境变量留在 shared，跨发布复用。
	git fetch --tags origin
	git archive origin/main | tar -x -C "${release}"

	cp "${SHARED_DIR}/.env.local" "${release}/.env.local"

	log "安装依赖"
	cd "${release}"
	pnpm install --frozen-lockfile

	log "构建"
	pnpm build

	log "切换软链"
	ln -sfn "${release}" "${CURRENT_LINK}"
	cd "${CURRENT_LINK}"

	log "迁移数据库（迁移前会自动备份）"
	if ! pnpm db:migrate; then
		log "数据库迁移失败；进程尚未重启，仍运行旧 release。回滚软链并中止发布"
		# 迁移失败的目录同样改名保留现场：否则它会以普通时间戳目录留在 releases/ 里，
		# 后续 --rollback 可能把从未启动过的它当成「上一版」（与健康检查失败同类陷阱）。
		if [[ -d "${release}" ]]; then
			mv "${release}" "${release}.failed" || log "警告：失败发布改名失败，请人工确认 ${release}"
		fi
		if [[ -n "${previous}" ]]; then
			ln -sfn "${previous}" "${CURRENT_LINK}"
			log "软链已恢复到 ${previous}"
		else
			if [[ -L "${CURRENT_LINK}" ]]; then
				rm -f "${CURRENT_LINK}"
				log "已移除指向失败发布的 current 软链"
			else
				log "没有上一个发布可恢复，请人工检查软链 ${CURRENT_LINK}"
			fi
		fi
		exit 1
	fi

	log "重启进程（pm2 delete + pm2 start，确保重读 ecosystem 的 cwd）"
	if ! start_release "${release}"; then
		log "新 release 启动失败（pm2 start 返回非零）"
	fi

	log "健康检查：等待 release=${release} 就绪（最多 60 秒）"
	if wait_for_health "${release}"; then
		pm2 save >/dev/null 2>&1 || log "警告：pm2 save 失败，请手动执行以持久化进程表"
		log "健康检查通过（release=${release}）"
	else
		log "健康检查失败：期望 release=${release}；最后健康响应：$(health_body)"

		# 失败发布改名保留现场：不参与清理，也不会被后续 --rollback 误当成「上一版」。
		if [[ -d "${release}" ]]; then
			mv "${release}" "${release}.failed" || log "警告：失败发布改名失败，请人工确认 ${release}"
		fi

		if [[ -n "${previous}" ]]; then
			log "自动回滚"
			if rollback_to "${previous}"; then
				log "已自动回滚到 ${previous}；失败发布保留在 ${release}.failed 供排查（确认无用后可手动删除）"
			else
				log "自动回滚后健康检查仍失败，请立即人工介入：pm2 logs ${APP_NAME}；当前软链 ${CURRENT_LINK} → $(readlink -f "${CURRENT_LINK}" 2>/dev/null || echo '?')"
			fi
		else
			# 首次发布失败：没有上一个 release 可回滚；清掉指向已改名失败目录的悬空软链。
			if [[ -L "${CURRENT_LINK}" ]]; then
				rm -f "${CURRENT_LINK}"
				log "已移除指向失败发布的 current 软链"
			fi
			log "没有可回滚的历史发布，请人工介入：pm2 logs ${APP_NAME}"
		fi
		exit 1
	fi

	# 注意：glob `[0-9]*/` 也会匹配 `<ts>.failed/`。失败现场既不计入保留数量，也不被清理；
	# 否则它可能顶掉一个健康的旧 release（实测：保留 2 个时 .failed 挤掉了更早的成功版）。
	log "清理旧发布（保留最近 ${KEEP_RELEASES} 个成功发布；*.failed 现场不计入也不清理）"
	ls -1dt "${RELEASES_DIR}"/[0-9]*/ 2>/dev/null | { grep -v '\.failed/$' || true; } | tail -n +"$((KEEP_RELEASES + 1))" | xargs -r rm -rf

	log "发布完成：${release}"
}

case "${1:-}" in
--rollback) rollback ;;
"") deploy ;;
*)
	log "未知参数：$1"
	exit 1
	;;
esac

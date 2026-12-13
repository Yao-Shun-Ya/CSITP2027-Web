#!/usr/bin/env bash
# 部署脚本（仅服务器使用）。
#
# 设计取舍：不做「就地覆盖」，而是把每次发布放进独立目录再切软链。
# 出问题时回滚只需要改一个软链，不需要重新构建，也不会留下半新半旧的文件。
#
# 用法：
#   ./deploy.sh              # 部署当前 origin/main
#   ./deploy.sh --rollback   # 回滚到上一个可用发布

set -euo pipefail

APP_NAME="csitp2027-web"
RELEASES_DIR="/opt/csitp2027/releases"
CURRENT_LINK="/opt/csitp2027/current"
SHARED_DIR="/opt/csitp2027/shared"
KEEP_RELEASES=5
HEALTH_URL="http://127.0.0.1:3000/api/health"

log() { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }

rollback() {
	local previous
	previous="$(ls -1dt "${RELEASES_DIR}"/*/ 2>/dev/null | sed -n '2p')"

	if [[ -z "${previous}" ]]; then
		log "没有可回滚的历史发布"
		exit 1
	fi

	log "回滚到 ${previous}"
	ln -sfn "${previous%/}" "${CURRENT_LINK}"
	pm2 reload "${APP_NAME}" --update-env
	log "回滚完成"
}

deploy() {
	local stamp release
	stamp="$(date '+%Y%m%d-%H%M%S')"
	release="${RELEASES_DIR}/${stamp}"

	log "准备发布目录 ${release}"
	mkdir -p "${release}" "${SHARED_DIR}"

	# 仓库内容进发布目录；数据库与环境变量留在 shared，跨发布复用。
	git fetch --tags origin
	git archive origin/main | tar -x -C "${release}"

	if [[ -f "${SHARED_DIR}/.env.local" ]]; then
		cp "${SHARED_DIR}/.env.local" "${release}/.env.local"
	else
		log "缺少 ${SHARED_DIR}/.env.local，请先按 docs/DEPLOY.md 配置"
		exit 1
	fi

	log "安装依赖"
	cd "${release}"
	pnpm install --frozen-lockfile

	log "构建"
	pnpm build

	log "切换软链"
	ln -sfn "${release}" "${CURRENT_LINK}"
	cd "${CURRENT_LINK}"

	log "迁移数据库（迁移前会自动备份）"
	pnpm db:migrate

	log "重载进程"
	pm2 reload "${APP_NAME}" --update-env || pm2 start ecosystem.config.cjs

	log "健康检查"
	for _ in $(seq 1 20); do
		if curl -fsS "${HEALTH_URL}" >/dev/null 2>&1; then
			log "健康检查通过"
			break
		fi
		sleep 3
	done

	if ! curl -fsS "${HEALTH_URL}" >/dev/null 2>&1; then
		log "健康检查失败，自动回滚"
		rollback
		exit 1
	fi

	log "清理旧发布（保留最近 ${KEEP_RELEASES} 个）"
	ls -1dt "${RELEASES_DIR}"/*/ 2>/dev/null | tail -n +"$((KEEP_RELEASES + 1))" | xargs -r rm -rf

	log "发布完成：${release}"
}

case "${1:-}" in
	--rollback) rollback ;;
	"") deploy ;;
	*) log "未知参数：$1"; exit 1 ;;
esac

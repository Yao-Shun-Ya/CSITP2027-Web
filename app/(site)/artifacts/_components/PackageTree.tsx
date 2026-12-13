'use client';

import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileText, Folder, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface TreeNode {
  name: string;
  note?: string;
  children?: TreeNode[];
}

export interface PackageTreeLabels {
  expandAll: string;
  collapseAll: string;
  ariaLabel: string;
  /** 目录条目数，例如「{count} 项」。 */
  itemCount: string;
  /** 整棵树的条目总数，例如「共 {count} 个条目」。 */
  totalCount: string;
  /** 树的用法提示。 */
  hint: string;
}

export interface PackageTreeProps {
  nodes: TreeNode[];
  labels: PackageTreeLabels;
}

function hasChildren(node: TreeNode): boolean {
  return node.children !== undefined && node.children.length > 0;
}

function keyOf(parent: string, name: string): string {
  return parent.length === 0 ? name : `${parent}/${name}`;
}

/** 默认展开到第二层：顶层目录打开、它的直接子项可见，更深一层才需要用户动手。 */
function defaultExpanded(nodes: readonly TreeNode[]): Set<string> {
  const paths = new Set<string>();

  for (const node of nodes) {
    if (hasChildren(node)) {
      paths.add(keyOf('', node.name));
    }
  }

  return paths;
}

function allExpanded(nodes: readonly TreeNode[], parent = ''): Set<string> {
  const paths = new Set<string>();

  for (const node of nodes) {
    if (!hasChildren(node)) {
      continue;
    }
    const path = keyOf(parent, node.name);
    paths.add(path);
    for (const child of allExpanded(node.children ?? [], path)) {
      paths.add(child);
    }
  }

  return paths;
}

function countNodes(nodes: readonly TreeNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countNodes(node.children ?? []), 0);
}

function TreeBranch({
  node,
  parent,
  depth,
  expanded,
  onToggle,
  itemCount,
}: {
  node: TreeNode;
  parent: string;
  depth: number;
  expanded: ReadonlySet<string>;
  onToggle: (path: string) => void;
  itemCount: string;
}): ReactNode {
  const path = keyOf(parent, node.name);
  const listId = useId();
  const open = expanded.has(path);
  const children = node.children ?? [];
  const folder = hasChildren(node);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    // 只加两条树形语义的键：→ 展开、← 收起。Tab 仍然是唯一的顺序导航。
    if (event.key === 'ArrowRight' && !open) {
      event.preventDefault();
      onToggle(path);
    }
    if (event.key === 'ArrowLeft' && open) {
      event.preventDefault();
      onToggle(path);
    }
  };

  if (!folder) {
    return (
      <li className="flex items-start gap-2 py-1">
        <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span className="flex min-w-0 flex-col">
          <span className="font-mono text-sm break-all text-fg">{node.name}</span>
          {node.note === undefined ? null : <span className="text-xs leading-relaxed text-fg-muted">{node.note}</span>}
        </span>
      </li>
    );
  }

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={() => {
          onToggle(path);
        }}
        onKeyDown={onKeyDown}
        aria-expanded={open}
        aria-controls={listId}
        className={cn(
          'flex items-start gap-2 rounded-md py-1 pr-2 text-left transition-colors duration-fast hover:bg-surface-2',
          'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        )}
      >
        {/* +/− 是明确的可操作符号；旋转箭头只表示方向，不表示「点这里」。 */}
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-xs border border-line-strong text-fg-muted"
        >
          {open ? <Minus className="size-3" /> : <Plus className="size-3" />}
        </span>
        <Folder aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-sm break-all text-fg">{node.name}</span>
            <span className="label-num text-fg-subtle">
              {itemCount.replace('{count}', String(children.length))}
            </span>
          </span>
          {node.note === undefined ? null : <span className="text-xs leading-relaxed text-fg-muted">{node.note}</span>}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.ul
            key="children"
            id={listId}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden border-l border-line pl-4"
          >
            {children.map((child) => (
              <TreeBranch
                key={child.name}
                node={child}
                parent={path}
                depth={depth + 1}
                expanded={expanded}
                onToggle={onToggle}
                itemCount={itemCount}
              />
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

/**
 * 发布包结构树。
 *
 * 默认状态是「两层」而不是「全收起」：读者一进来就该看见包里有哪几个顶层目录，
 * 而不是先看到七个折叠条。展开/收起用 +/− 明示，整棵树只用 Tab 就能走完，
 * 方向键 →/← 与 +/− 等价。
 */
export function PackageTree({ nodes, labels }: PackageTreeProps): ReactNode {
  const treeId = useId();
  const [expanded, setExpanded] = useState<Set<string>>(() => defaultExpanded(nodes));
  const everyPath = useMemo(() => allExpanded(nodes), [nodes]);
  const total = useMemo(() => countNodes(nodes), [nodes]);

  const toggle = (path: string): void => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }

      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-controls={treeId}
          onClick={() => {
            setExpanded(new Set(everyPath));
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {labels.expandAll}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-controls={treeId}
          onClick={() => {
            setExpanded(new Set());
          }}
        >
          <Minus className="size-4" aria-hidden="true" />
          {labels.collapseAll}
        </Button>
        <span className="label-num text-fg-subtle">
          {labels.totalCount.replace('{count}', String(total))}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-fg-subtle">{labels.hint}</p>

      <ul id={treeId} aria-label={labels.ariaLabel} className="flex flex-col gap-1">
        {nodes.map((node) => (
          <TreeBranch
            key={node.name}
            node={node}
            parent=""
            depth={0}
            expanded={expanded}
            onToggle={toggle}
            itemCount={labels.itemCount}
          />
        ))}
      </ul>
    </div>
  );
}
PackageTree.displayName = 'PackageTree';

'use client';

import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, FileText, Folder } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface TreeNode {
  name: string;
  note?: string;
  children?: TreeNode[];
}

export interface PackageTreeProps {
  nodes: TreeNode[];
  expandAllLabel: string;
  collapseAllLabel: string;
  ariaLabel: string;
}

function TreeBranch({ node, depth }: { node: TreeNode; depth: number }): ReactNode {
  const hasChildren = node.children !== undefined && node.children.length > 0;
  const [open, setOpen] = useState(depth === 0);

  if (!hasChildren) {
    return (
      <li className="flex items-start gap-2 py-1">
        <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span className="flex flex-col">
          <span className="font-mono text-sm text-fg">{node.name}</span>
          {node.note === undefined ? null : <span className="text-xs text-fg-muted">{node.note}</span>}
        </span>
      </li>
    );
  }

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
        }}
        aria-expanded={open}
        className={cn(
          'flex items-start gap-2 rounded-md py-1 text-left transition-colors duration-fast hover:bg-surface-2',
          'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        )}
      >
        <ChevronRight
          aria-hidden="true"
          className={cn('mt-0.5 size-4 shrink-0 text-fg-subtle transition-transform duration-fast', open && 'rotate-90')}
        />
        <Folder aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
        <span className="flex flex-col">
          <span className="font-mono text-sm text-fg">{node.name}</span>
          {node.note === undefined ? null : <span className="text-xs text-fg-muted">{node.note}</span>}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.ul
            key="children"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden border-l border-line pl-4"
          >
            {node.children?.map((child) => (
              <TreeBranch key={child.name} node={child} depth={depth + 1} />
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

export function PackageTree({
  nodes,
  expandAllLabel,
  collapseAllLabel,
  ariaLabel,
}: PackageTreeProps): ReactNode {
  // 全部展开/折叠靠换 key 重建子树：节点数量只有两层，
  // 重建比给每个节点发事件更简单，也不会留下半开半合的状态。
  const [generation, setGeneration] = useState(0);
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setExpanded(true);
            setGeneration((value) => value + 1);
          }}
        >
          {expandAllLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setExpanded(false);
            setGeneration((value) => value + 1);
          }}
        >
          {collapseAllLabel}
        </Button>
      </div>

      <ul key={`${String(generation)}-${String(expanded)}`} aria-label={ariaLabel} className="flex flex-col gap-1">
        {nodes.map((node) => (
          <TreeBranch key={node.name} node={node} depth={expanded ? 0 : 1} />
        ))}
      </ul>
    </div>
  );
}
PackageTree.displayName = 'PackageTree';

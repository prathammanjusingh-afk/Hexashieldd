import type { ReactNode } from "react";

export interface BranchedMenuItem {
  value: string;
  label: string;
  href?: string;
  icon?: ReactNode | unknown;
}

export interface BranchedMenuSection {
  value?: string;
  label: string;
  children?: BranchedMenuItem[];
}

export interface BranchedMenuProps {
  items?: BranchedMenuSection[];
  defaultOpen?: number | number[];
  defaultActive?: string;
  value?: string;
  onSelect?: (value: string, item: BranchedMenuItem | BranchedMenuSection) => void;
  onToggle?: (index: number, isOpen: boolean) => void;
  color?: string;
  accentColor?: string;
  lineColor?: string;
  width?: number;
  rowHeight?: number;
  indent?: number;
  trunk?: number;
  radius?: number;
  lineWidth?: number;
  fontSize?: number;
  drawDuration?: number;
  foldDuration?: number;
  className?: string;
}

declare const BranchedMenu: (props: BranchedMenuProps) => JSX.Element;

export default BranchedMenu;

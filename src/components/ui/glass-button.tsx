import type { ReactNode } from "react"
import { Link } from "react-router-dom"

type GlassButtonProps = {
  children: ReactNode
  to?: string
  onClick?: () => void
  kind?: "primary" | "secondary" | "quiet"
  className?: string
  type?: "button" | "submit"
  disabled?: boolean
}

export function GlassButton({ children, to, onClick, kind = "secondary", className = "", type = "button", disabled = false }: GlassButtonProps) {
  const classes = `glass-button glass-${kind} ${className}`
  return to
    ? <Link className={classes} to={to}>{children}</Link>
    : <button className={classes} type={type} onClick={onClick} disabled={disabled}>{children}</button>
}

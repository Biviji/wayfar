import type { ButtonHTMLAttributes, ReactNode } from "react";
import { HeartIcon } from "./icons";
import styles from "./heartToggle.module.css";

interface HeartToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  /** On: the heart is filled and the button turns red. */
  pressed: boolean;
  /** 36 (default), 38 or 40 px tall. */
  size?: 36 | 38 | 40;
  iconSize?: number;
  children?: ReactNode;
}

/**
 * A pill button with a heart that fills in when it's on (like, save). One look everywhere:
 * outlined while off; red outline, red text and a filled heart while on.
 */
export function HeartToggle({
  pressed,
  size = 36,
  iconSize = 15,
  className,
  children,
  ...rest
}: HeartToggleProps) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={pressed}
      data-size={size}
      className={className ? `${styles.toggle} ${className}` : styles.toggle}
    >
      <HeartIcon size={iconSize} fill={pressed ? "currentColor" : "none"} />
      {children}
    </button>
  );
}

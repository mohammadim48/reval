import paths from "./icons";
export function Icon({ n, s = 20 }) {
  return (
    <svg
      aria-hidden
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      dangerouslySetInnerHTML={{ __html: paths[n] }}
    />
  );
}
export function Button({ label, n, click, cls = "icon" }) {
  return (
    <button
      type="button"
      className={cls}
      aria-label={label}
      title={label}
      onClick={click}
    >
      <Icon n={n} s={19} />
    </button>
  );
}

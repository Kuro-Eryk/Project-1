// Họa tiết mạng nhện mảnh ở góc màn hình, mờ nhẹ và không che nội dung.
export default function SpiderWebDecoration() {
  const web = (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 0 L200 0 M0 0 L170 70 M0 0 L110 130 M0 0 L40 190 M0 0 L0 200" />
        <path d="M35 0 Q30 22 18 38 Q8 55 0 70" />
        <path d="M75 0 Q68 42 45 72 Q22 102 0 125" />
        <path d="M120 0 Q108 65 72 112 Q38 155 0 180" />
        <path d="M170 0 Q150 90 100 148 Q55 195 8 200" />
      </g>
    </svg>
  );
  return (
    <>
      <div className="web-decoration web-top-left">{web}</div>
      <div className="web-decoration web-bottom-right">{web}</div>
    </>
  );
}

export function SpiderLogo() {
  return (
    <svg className="logo-mark" viewBox="0 0 48 48" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="24" cy="24" r="4" fill="currentColor" stroke="none" />
        <path d="M24 24 L24 4 M24 24 L41 10 M24 24 L44 28 M24 24 L34 42 M24 24 L14 42 M24 24 L4 28 M24 24 L7 10" />
        <path d="M15 12 Q24 17 33 12 Q37 22 35 32 Q24 38 13 32 Q11 22 15 12" />
      </g>
    </svg>
  );
}

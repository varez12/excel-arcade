export default function BrandLogo({ className = 'brand-logo' }) {
  return (
    <img
      src="./icons/brand-logo.jpg"
      alt=""
      width={256}
      height={256}
      decoding="async"
      draggable={false}
      className={className}
      aria-hidden="true"
    />
  );
}

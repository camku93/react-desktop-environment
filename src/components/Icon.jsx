const isImage = (icon) => /^(https?:|data:)|\.(svg|png|jpe?g|webp|gif)$/i.test(icon);

export default function Icon({ icon, size, className = "" }) {
  if (isImage(icon)) {
    return <img src={icon} alt="" draggable={false} className={`shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
  }
  if (icon.startsWith("fa-")) {
    return <i className={`fas ${icon} shrink-0 inline-flex! items-center justify-center ${className}`} style={{ width: size, height: size, fontSize: `calc(${size} * 0.8)` }} />;
  }
  return (
    <span aria-hidden="true" className={`shrink-0 inline-flex items-center justify-center leading-none font-emoji ${className}`} style={{ width: size, height: size, fontSize: `calc(${size} * 0.8)` }}>
      {icon}
    </span>
  );
}

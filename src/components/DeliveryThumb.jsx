import { useState } from "react";

// Miniatura do Drive, com um segundo endereço se o primeiro falhar
export default function DeliveryThumb({ id, size, className }) {
  const [src, setSrc] = useState(`https://drive.google.com/thumbnail?id=${id}&sz=w${size}`);
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      draggable={false}
      className={className}
      onError={() => setSrc((current) => (current.includes("lh3.") ? current : `https://lh3.googleusercontent.com/d/${id}=w${size}`))}
    />
  );
}

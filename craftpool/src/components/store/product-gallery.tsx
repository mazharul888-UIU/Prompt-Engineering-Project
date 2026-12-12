"use client";

import { useState } from "react";
import Image from "next/image";

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const photos = images.length ? images : ["/file.svg"];
  const [selected, setSelected] = useState(0);
  return <div className="product-gallery">
    <div className="product-gallery-main"><Image src={photos[selected]} alt={title} fill priority sizes="(max-width: 800px) 100vw, 55vw" unoptimized /></div>
    {photos.length > 1 && <div className="product-gallery-thumbs">{photos.map((photo, index) => <button key={`${photo}-${index}`} aria-label={`View image ${index + 1}`} aria-pressed={selected === index} onClick={() => setSelected(index)}><Image src={photo} alt="" fill sizes="80px" unoptimized /></button>)}</div>}
  </div>;
}

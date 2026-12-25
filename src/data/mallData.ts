export interface MallFloorInfo {
  floor: number;
  code: string;
  badge: string;
  name: string;
  shortName: string;
  description: string;
  tenants: string;
  areaInfo: string;
  accentHex: number;
  accentCss: string;
  exteriorY: number;
  flyTargetY: number;
  bannerSubtitle: string;
}

export interface MallZone {
  id: string;
  label: string;
  pos: [number, number, number];
  yaw: number;
  pitch: number;
}

export interface MallProduct {
  id: string;
  name: string;
  tenant: string;
  floorLabel: string;
  priceRp: string;
  description: string;
  actionLabel: string;
  hotspotPos: [number, number, number];
}

export const MALL_FLOORS: MallFloorInfo[] = [
  {
    floor: 1,
    code: "LT. 1",
    badge: "LT. 1 · GRAND ATRIUM BOUTIQUE",
    name: "Fashion & Luxury Boutique",
    shortName: "Fashion & Boutique",
    description:
      "Koleksi busana haute couture, tas kulit eksklusif, jam tangan, dan butik partner pilihan di lantai utama.",
    tenants: "Maison Aurelia · Veloce Leather · Atelier Nusantara",
    areaInfo: "3.800 m² · 24 Boutique",
    accentHex: 0xe6b89c,
    accentCss: "#e6b89c",
    exteriorY: 7.5,
    flyTargetY: 7.8,
    bannerSubtitle: "COLLECTION DE LUXE · PARTNER BOUTIQUES",
  },
  {
    floor: 2,
    code: "LT. 2",
    badge: "LT. 2 · FLAGSHIP WALKABLE SHOWROOM",
    name: "Home & Living Gallery",
    shortName: "Home & Living",
    description:
      "Furnitur mewah, pencahayaan arsitektural, dan dekorasi eksklusif dari tenant kurasi terbaik — siap dijelajahi interaktif.",
    tenants: "Montara Home · Chayang Living · Lumina Atelier",
    areaInfo: "3.400 m² · 18 Showroom",
    accentHex: 0xe5c17b,
    accentCss: "#e5c17b",
    exteriorY: 14.5,
    flyTargetY: 14.8,
    bannerSubtitle: "CURATED FURNITURE · ARCHITECTURAL LIGHTING",
  },
  {
    floor: 3,
    code: "LT. 3",
    badge: "LT. 3 · INNOVATION & ESPORTS",
    name: "Tech & Gaming Hub",
    shortName: "Tech & Gaming",
    description:
      "Flagship gadget, PC gaming custom, audio hi-fi, smart home, serta arena demo teknologi interaktif.",
    tenants: "Aether Tech Studio · Volt PC Lab · Vela Home Tech",
    areaInfo: "3.100 m² · 16 Tech Store",
    accentHex: 0x7bc8f6,
    accentCss: "#7bc8f6",
    exteriorY: 21.5,
    flyTargetY: 21.8,
    bannerSubtitle: "SMART LIVING · HI-FI & PRO GAMING",
  },
  {
    floor: 4,
    code: "LT. 4",
    badge: "LT. 4 · PANORAMIC ROOFTOP",
    name: "Sky Lounge & Café",
    shortName: "Sky Lounge & Café",
    description:
      "Destinasi kuliner premium, specialty coffee roastery, sky terrace senja, dan ruang acara eksklusif.",
    tenants: "Noir Sky Bistro · Kopi Senja Roastery · Velvet Terrace",
    areaInfo: "2.600 m² · 12 Dining & Café",
    accentHex: 0xf4a86e,
    accentCss: "#f4a86e",
    exteriorY: 28.5,
    flyTargetY: 28.8,
    bannerSubtitle: "CULINARY · ARTISAN COFFEE · ROOFTOP EVENTS",
  },
];

export const MALL_ZONES: MallZone[] = [
  {
    id: "atrium",
    label: "Atrium Utama",
    pos: [0, 1.65, 5.4],
    yaw: 0,
    pitch: -0.04,
  },
  {
    id: "lounge",
    label: "Zona Sofa & Lounge",
    pos: [-2.6, 1.65, 2.2],
    yaw: 0.45,
    pitch: -0.08,
  },
  {
    id: "dining",
    label: "Zona Meja & Bar",
    pos: [4.2, 1.65, 2.4],
    yaw: -0.68,
    pitch: -0.06,
  },
  {
    id: "decor",
    label: "Zona Lampu & Dekor",
    pos: [-4.6, 1.65, -1.0],
    yaw: -1.12,
    pitch: 0.04,
  },
  {
    id: "balcony",
    label: "Sky Balcony",
    pos: [0.2, 1.65, -5.6],
    yaw: 0.05,
    pitch: -0.03,
  },
];

export const MALL_PRODUCTS: Record<string, MallProduct> = {
  sofa: {
    id: "sofa",
    name: "Montara Signature Velvet Sofa 3-Seater",
    tenant: "MONTARA HOME · LT. 2",
    floorLabel: "Zona Sofa & Lounge",
    priceRp: "Rp 28.500.000",
    description:
      "Sofa 3-dudukan bergaya arsitektural dengan rangka kayu solid dan pilihan kain velvet premium anti-noda. Klik untuk mengganti warna bahan secara real-time.",
    actionLabel: "Ganti Warna Bahan",
    hotspotPos: [-3.5, 1.45, -0.4],
  },
  chair: {
    id: "chair",
    name: "Chayang Nordic Swivel Lounge Chair",
    tenant: "CHAYANG LIVING · LT. 2",
    floorLabel: "Zona Sofa & Lounge",
    priceRp: "Rp 9.750.000",
    description:
      "Kursi lounge ergonomis berlapis tekstil tenun hangat dengan kaki kayu walnut solid. Klik untuk memutar posisi kursi 45°.",
    actionLabel: "Putar Kursi 45°",
    hotspotPos: [-1.2, 1.35, 0.9],
  },
  table: {
    id: "table",
    name: "Aurelia Walnut Round Coffee Table",
    tenant: "MONTARA HOME · LT. 2",
    floorLabel: "Zona Sofa & Lounge",
    priceRp: "Rp 6.400.000",
    description:
      "Meja kopi bundar presisi dengan opsi permukaan Natural Walnut, Carrara Marble, atau Smoked Obsidian.",
    actionLabel: "Ganti Finishing Meja",
    hotspotPos: [-3.2, 1.05, 1.45],
  },
  lamp: {
    id: "lamp",
    name: "Lumina Halo Pendant Chandelier",
    tenant: "LUMINA ATELIER · LT. 2",
    floorLabel: "Zona Lampu & Dekor",
    priceRp: "Rp 12.900.000",
    description:
      "Lampu gantung modern beraksen kuningan hangat dengan dimmer LED 2700K untuk suasana galeri mewah.",
    actionLabel: "Ubah Intensitas Lampu",
    hotspotPos: [-3.2, 2.75, 0.55],
  },
  fireplace: {
    id: "fireplace",
    name: "Hearth Bio-Ethanol Architectural Fireplace",
    tenant: "CHAYANG LIVING · LT. 2",
    floorLabel: "Zona Lampu & Dekor",
    priceRp: "Rp 18.200.000",
    description:
      "Perapian dekoratif bebas asap berbasis bio-ethanol dengan bingkai batu marmer gelap untuk ruang tamu premium.",
    actionLabel: "Nyalakan / Matikan Api",
    hotspotPos: [-7.9, 1.55, -0.3],
  },
  curtain: {
    id: "curtain",
    name: "Vela Smart Motorized Panoramic Curtain",
    tenant: "VELA HOME TECH · LT. 3",
    floorLabel: "Sky Balcony",
    priceRp: "Rp 14.500.000",
    description:
      "Tirai pintar otomatis setinggi langit-langit dengan rel senyap dan kontrol pencahayaan skyline.",
    actionLabel: "Buka / Tutup Tirai",
    hotspotPos: [2.8, 2.45, -4.5],
  },
  fountain: {
    id: "fountain",
    name: "Serenity Marble Atrium Water Feature",
    tenant: "LUMINA ATELIER · LT. 2",
    floorLabel: "Zona Meja & Bar",
    priceRp: "Rp 22.000.000",
    description:
      "Elemen air dekoratif marmer Carrara dengan sirkulasi halus dan pencahayaan kolam hangat untuk ruang komersial & residensial.",
    actionLabel: "Nyalakan / Matikan Air",
    hotspotPos: [5.4, 1.55, -1.6],
  },
};

export const SOFA_PALETTES = [
  { name: "Champagne Gold", hex: 0xd8be8b },
  { name: "Obsidian Velvet", hex: 0x2d323e },
  { name: "Emerald Royal", hex: 0x265949 },
  { name: "Terracotta", hex: 0xa6583d },
];

export const TABLE_FINISHES = [
  { name: "Natural Walnut", hex: 0x7b5438, roughness: 0.42, metalness: 0.06 },
  { name: "Carrara Marble", hex: 0xe6e3dc, roughness: 0.22, metalness: 0.05 },
  { name: "Smoked Obsidian", hex: 0x262930, roughness: 0.18, metalness: 0.28 },
];

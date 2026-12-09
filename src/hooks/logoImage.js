export const LOGO_MAX_FILE_MB = 5;
export const LOGO_SIZE_PX = 256;

const ALLOWED_TYPES = /^image\/(png|jpeg|webp)$/;

const checkFile = (file) => {
  if (!file) return "ছবি সিলেক্ট করুন";
  if (!ALLOWED_TYPES.test(file.type)) return "শুধু PNG, JPG বা WebP ছবি দিন";
  if (file.size > LOGO_MAX_FILE_MB * 1024 * 1024) return `ছবি ${LOGO_MAX_FILE_MB}MB এর বেশি হতে পারবে না`;
  return "";
};

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("ছবি পড়া যায়নি"));
    };
    img.src = url;
  });

// Business logo: aspect ratio ঠিক রেখে সর্বোচ্চ 256x256, transparent PNG থাকবে
export const readLogoFile = async (file) => {
  const err = checkFile(file);
  if (err) throw new Error(err);
  const img = await loadImage(file);
  const scale = Math.min(LOGO_SIZE_PX / img.width, LOGO_SIZE_PX / img.height, 1);
  const w = Math.max(Math.round(img.width * scale), 1);
  const h = Math.max(Math.round(img.height * scale), 1);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  let out = c.toDataURL("image/png");
  if (out.length > 250000) out = c.toDataURL("image/webp", 0.85);
  if (out.length > 280000) throw new Error("ছবিটি অনেক বড়, ছোট ছবি দিন");
  return out;
};

// Profile photo: মাঝখান থেকে square crop, সর্বোচ্চ 256x256
export const readAvatarFile = async (file) => {
  const err = checkFile(file);
  if (err) throw new Error(err);
  const img = await loadImage(file);
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  const S = Math.max(Math.min(side, LOGO_SIZE_PX), 1);
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, S, S);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, S, S);
  const out = c.toDataURL("image/jpeg", 0.9);
  if (out.length > 280000) throw new Error("ছবিটি অনেক বড়, ছোট ছবি দিন");
  return out;
};
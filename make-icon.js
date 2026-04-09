const fs = require("fs");
const sharp = require("sharp");
const toIco = require("to-ico");

async function make() {
  // Resize to 256x256 first
  const png256 = await sharp("electron/icon.png")
    .resize(256, 256)
    .png()
    .toBuffer();

  const ico = await toIco([png256]);
  fs.writeFileSync("electron/icon.ico", ico);
  console.log("✓ electron/icon.ico created successfully");
}

make().catch(console.error);

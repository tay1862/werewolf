const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'game.db'));

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT NOT NULL,
    ability TEXT NOT NULL DEFAULT '',
    team TEXT NOT NULL DEFAULT 'village',
    image_filename TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const SEED_ROLES = [
  {
    name: 'werewolf',
    display_name: 'Werewolf',
    description: 'ໝາປ່າໂຫດຮ້າຍທີ່ຊ່ອນຕົວຢູ່ໃນໝູ່ບ້ານ',
    ability: 'ກາງຄືນ: ເລືອກຂ້າຜູ້ຫຼິ້ນ 1 ຄົນ ຮ່ວມກັບທີມ Wolf',
    team: 'werewolf',
    image_filename: 'werewolf.png',
  },
  {
    name: 'alphaWolf',
    display_name: 'Alpha Wolf',
    description: 'ຫົວໜ້າຝູງໝາປ່າ ມີພະລັງເໜືອກ່ວາ Werewolf ທຳມະດາ',
    ability: 'ກາງຄືນ: ເລືອກຂ້າຜູ້ຫຼິ້ນ 1 ຄົນ ຖ້າຕາຍສາມາດປ່ຽນ Villager 1 ຄົນເປັນ Werewolf',
    team: 'werewolf',
    image_filename: 'alphaWolf.png',
  },
  {
    name: 'villager',
    display_name: 'Villager',
    description: 'ຊາວບ້ານທຳມະດາທີ່ຕ້ອງການກຳຈັດໝາປ່າ',
    ability: 'ກາງວັນ: ໃຊ້ສິດລົງຄະແນນໄລ່ຜູ້ຕ້ອງສົງໄສ',
    team: 'village',
    image_filename: 'villager.png',
  },
  {
    name: 'seer',
    display_name: 'Seer',
    description: 'ໝໍດູທີ່ມີຕາວິເສດເຫັນຄວາມຈິງ',
    ability: 'ກາງຄືນ: ເລືອກເບິ່ງວ່າຜູ້ຫຼິ້ນ 1 ຄົນເປັນ Werewolf ຫຼືບໍ່',
    team: 'village',
    image_filename: 'seer.png',
  },
  {
    name: 'doctor',
    display_name: 'Doctor',
    description: 'ໝໍປະຈຳໝູ່ບ້ານຜູ້ສາມາດຊ່ວຍຊີວິດໄດ້',
    ability: 'ກາງຄືນ: ເລືອກປ້ອງກັນຜູ້ຫຼິ້ນ 1 ຄົນ (ລວມຕົນເອງໄດ້ ແຕ່ຕິດຕໍ່ກັນບໍ່ໄດ້)',
    team: 'village',
    image_filename: 'doctor.png',
  },
  {
    name: 'bodyguard',
    display_name: 'Bodyguard',
    description: 'ຜູ້ຮັກສາຄວາມປອດໄພທີ່ພ້ອມສລະຊີວິດເພື່ອຄົນອື່ນ',
    ability: 'ກາງຄືນ: ປ້ອງກັນ 1 ຄົນ ຖ້າເປົ້າໝາຍຖືກໂຈມຕີ Bodyguard ຈະຕາຍແທນ',
    team: 'village',
    image_filename: 'bodyguard.png',
  },
  {
    name: 'witch',
    display_name: 'Witch',
    description: 'ແມ່ມົດທີ່ມີຢາວິເສດສອງຊະນິດໃນຄອງຄອງ',
    ability: 'ມີຢາ 2 ຂວດ: ຢາຊຸບຊີວິດ (ໃຊ້ 1 ຄັ້ງ) ແລະ ຢາພິດ (ຂ້າ 1 ຄົນ, ໃຊ້ 1 ຄັ້ງ)',
    team: 'village',
    image_filename: 'witch.png',
  },
  {
    name: 'hunter',
    display_name: 'Hunter',
    description: 'ນັກລ່າຜູ້ບໍ່ຍອມຕາຍໂດຍບໍ່ສູ້',
    ability: 'ເມື່ອຕາຍ: ສາມາດຍິງຜູ້ຫຼິ້ນ 1 ຄົນຕາຍດ້ວຍທັນທີ',
    team: 'village',
    image_filename: 'hunter.png',
  },
  {
    name: 'mayor',
    display_name: 'Mayor',
    description: 'ນາຍົກທີ່ມີອຳນາດໃນໝູ່ບ້ານ',
    ability: 'ຄະແນນໂຫວດຂອງ Mayor ນັບເປັນ 2 ສຽງ ເມື່ອເປີດເຜີຍຕົວຕົນ',
    team: 'village',
    image_filename: 'mayor.png',
  },
  {
    name: 'cupid',
    display_name: 'Cupid',
    description: 'ເທບແຫ່ງຄວາມຮັກທີ່ສ້າງພັນທະລະຫວ່າງສອງຫົວໃຈ',
    ability: 'ຄືນທຳອິດ: ເລືອກຜູ້ຫຼິ້ນ 2 ຄົນໃຫ້ຕົກຫຼຸ່ມຮັກ ຖ້າຄົນໜຶ່ງຕາຍອີກຄົນຕ້ອງຕາຍດ້ວຍ',
    team: 'village',
    image_filename: 'cupid.png',
  },
  {
    name: 'drunk',
    display_name: 'Drunk',
    description: 'ຄົນເມົາທີ່ບໍ່ຮູ້ວ່າຕົນເອງເປັນໃຜຈົນກ່ວາຈະສ່າງເມົາ',
    ability: 'ບໍ່ຮູ້ Role ຕົນເອງຈົນຮອດຄືນທີ 3 ຈາກນັ້ນຈະກາຍເປັນ Role ສຸ່ມ',
    team: 'village',
    image_filename: 'drunk.png',
  },
  {
    name: 'fool',
    display_name: 'Fool',
    description: 'ຕົວຕະຫຼົກຜູ້ຕ້ອງການໃຫ້ຊາວບ້ານໂຫວດໄລ່ຕົນເອງ',
    ability: 'ຊະນະຖ້າຖືກໂຫວດໄລ່ອອກໃນຊ່ວງກາງວັນ (ຝ່າຍ Neutral)',
    team: 'neutral',
    image_filename: 'fool.png',
  },
  {
    name: 'tanner',
    display_name: 'Tanner',
    description: 'ຊ່າງຟອກໜັງຜູ້ເມື່ອຍລ້າຊີວິດແລະຕ້ອງການຕາຍ',
    ability: 'ຊະນະຖ້າຕາຍ ບໍ່ວ່າຈະຖືກຂ້າກາງຄືນຫຼືໂຫວດກາງວັນ (ຝ່າຍ Neutral)',
    team: 'neutral',
    image_filename: 'tanner.png',
  },
];

const insertRole = db.prepare(`
  INSERT OR IGNORE INTO roles (name, display_name, description, ability, team, image_filename)
  VALUES (@name, @display_name, @description, @ability, @team, @image_filename)
`);

const seedAll = db.transaction(() => {
  for (const role of SEED_ROLES) {
    insertRole.run(role);
  }
});

seedAll();

module.exports = db;

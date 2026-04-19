const XLSX = require("xlsx");
const fs = require("fs");

const filePath = "./users.xlsx";

const saveUserToExcel = (userData) => {
  let data = [];

  if (fs.existsSync(filePath)) {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    data = XLSX.utils.sheet_to_json(sheet);
  }

  data.push(userData);

  const newSheet = XLSX.utils.json_to_sheet(data);
  const newWorkbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(newWorkbook, newSheet, "Users");
  XLSX.writeFile(newWorkbook, filePath);
};

module.exports = saveUserToExcel;
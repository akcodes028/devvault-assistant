const SHEETS = {
  links: "Links",
  notes: "Notes",
  todos: "Todos",
  prompts: "Prompts",
  snippets: "Snippets",
  commands: "Commands",
};

const SHEET_COLUMNS = {
  links: ["id", "title", "url", "tags"],
  notes: ["id", "title", "content", "tags"],
  todos: ["id", "task", "status", "priority", "tags"],
  prompts: ["id", "title", "prompt", "tags"],
  snippets: ["id", "title", "code", "language", "tags"],
  commands: ["id", "command", "description", "tags"],
};

function doGet(event) {
  const action = event && event.parameter && event.parameter.action;

  if (action === "getAll") {
    return jsonResponse({
      ok: true,
      data: getAll(),
      fetchedAt: new Date().toISOString(),
    });
  }

  if (action === "getAllJsonp") {
    return jsonpResponse(event.parameter.callback, {
      ok: true,
      data: getAll(),
      fetchedAt: new Date().toISOString(),
    });
  }

  return jsonResponse(
    {
      ok: false,
      error: "Unknown action. Use ?action=getAll",
    },
    400
  );
}

function doPost(event) {
  try {
    const payload = parsePostPayload(event);
    const action = payload.action || "create";
    const type = payload.type;

    if (!SHEETS[type]) {
      return jsonResponse(
        {
          ok: false,
          error: "Invalid type. Use links, notes, todos, prompts, snippets, or commands.",
        },
        400
      );
    }

    const record =
      action === "delete"
        ? deleteRecord(type, payload.id)
        : action === "update"
          ? updateRecord(type, payload.id, payload.record || {})
          : appendRecord(type, payload.record || {});

    return jsonResponse({
      ok: true,
      action: action,
      type: type,
      record: record,
      savedAt: new Date().toISOString(),
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: error.message,
      },
      500
    );
  }
}

function getAll() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();

  return {
    links: readSheet(spreadsheet, SHEETS.links),
    notes: readSheet(spreadsheet, SHEETS.notes),
    todos: readSheet(spreadsheet, SHEETS.todos),
    prompts: readSheet(spreadsheet, SHEETS.prompts),
    snippets: readSheet(spreadsheet, SHEETS.snippets),
    commands: readSheet(spreadsheet, SHEETS.commands),
  };
}

function appendRecord(type, record) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheet(spreadsheet, SHEETS[type], SHEET_COLUMNS[type]);
  const columns = getSheetColumns(sheet, SHEET_COLUMNS[type]);
  const normalizedRecord = normalizeRecordForSheet(type, record);
  const row = columns.map(function (column) {
    return normalizedRecord[column] || "";
  });

  sheet.appendRow(row);

  return normalizedRecord;
}

function updateRecord(type, id, record) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheet(spreadsheet, SHEETS[type], SHEET_COLUMNS[type]);
  const columns = getSheetColumns(sheet, SHEET_COLUMNS[type]);
  const normalizedRecord = normalizeRecordForSheet(type, Object.assign({}, record, { id: id }));
  const rowIndex = findRowIndexById(sheet, String(id));
  const row = columns.map(function (column) {
    return normalizedRecord[column] || "";
  });

  if (rowIndex === -1) {
    sheet.appendRow(row);
  } else {
    sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
  }

  return normalizedRecord;
}

function deleteRecord(type, id) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheet(spreadsheet, SHEETS[type], SHEET_COLUMNS[type]);
  const rowIndex = findRowIndexById(sheet, String(id));

  if (rowIndex !== -1) {
    sheet.deleteRow(rowIndex);
  }

  return {
    id: String(id),
    deleted: rowIndex !== -1,
  };
}

function findRowIndexById(sheet, id) {
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return -1;
  }

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();

  for (let index = 0; index < ids.length; index += 1) {
    if (String(ids[index][0]) === id) {
      return index + 2;
    }
  }

  return -1;
}

function getOrCreateSheet(spreadsheet, sheetName, defaultColumns) {
  let sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(defaultColumns);
  }

  return sheet;
}

function getSheetColumns(sheet, defaultColumns) {
  const lastColumn = sheet.getLastColumn();

  if (lastColumn === 0) {
    sheet.appendRow(defaultColumns);
    return defaultColumns;
  }

  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function (header) {
    return normalizeHeader(header);
  });

  return headers.filter(Boolean).length ? headers : defaultColumns;
}

function normalizeRecordForSheet(type, record) {
  const id = String(record.id || Date.now());
  const tags = Array.isArray(record.tags) ? record.tags.join(",") : String(record.tags || "");

  const records = {
    links: {
      id: id,
      title: record.title || "",
      url: record.url || record.content || "",
      tags: tags,
    },
    notes: {
      id: id,
      title: record.title || "",
      content: record.content || "",
      tags: tags,
    },
    todos: {
      id: id,
      task: record.task || record.title || record.content || "",
      status: record.status || "pending",
      priority: record.priority || "medium",
      tags: tags,
    },
    prompts: {
      id: id,
      title: record.title || "",
      prompt: record.prompt || record.content || "",
      tags: tags,
    },
    snippets: {
      id: id,
      title: record.title || "",
      code: record.code || record.content || "",
      language: record.language || "javascript",
      tags: tags,
    },
    commands: {
      id: id,
      command: record.command || record.content || "",
      description: record.description || record.title || "",
      tags: tags,
    },
  };

  return records[type];
}

function parsePostPayload(event) {
  const contents =
    event && event.postData && event.postData.contents ? event.postData.contents : "{}";

  return JSON.parse(contents);
}

function readSheet(spreadsheet, sheetName) {
  const sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    return [];
  }

  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0].map(function (header) {
    return normalizeHeader(header);
  });

  return values
    .slice(1)
    .filter(function (row) {
      return row.some(function (cell) {
        return cell !== "";
      });
    })
    .map(function (row) {
      return rowToObject(headers, row);
    });
}

function rowToObject(headers, row) {
  return headers.reduce(function (record, header, index) {
    if (!header) {
      return record;
    }

    record[header] = formatCellValue(row[index]);
    return record;
  }, {});
}

function normalizeHeader(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function formatCellValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function jsonpResponse(callback, payload) {
  const callbackName = String(callback || "").replace(/[^\w.$]/g, "");

  if (!callbackName) {
    return jsonResponse({
      ok: false,
      error: "Missing callback.",
    });
  }

  return ContentService.createTextOutput(
    callbackName + "(" + JSON.stringify(payload) + ");"
  ).setMimeType(ContentService.MimeType.JAVASCRIPT);
}

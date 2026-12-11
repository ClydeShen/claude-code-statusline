export default String.raw`{
  "catalog": [
    {
      "id": "model",
      "label": "Model",
      "description": "Active model, with reasoning effort when the model reports one.",
      "modes": ["full", "name"],
      "hasStyle": false,
      "hasBasis": false,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "dir",
      "label": "Directory",
      "description": "Current folder. Links to the git remote in terminals that support links.",
      "modes": ["name"],
      "hasStyle": true,
      "hasBasis": false,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "branch",
      "label": "Git branch",
      "description": "Checked-out branch, or the short commit when detached. Hidden outside git.",
      "modes": ["name"],
      "hasStyle": true,
      "hasBasis": false,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "context",
      "label": "Context",
      "description": "How much of the context window is used (or left), measured against the auto-compact point.",
      "modes": ["bar", "percent"],
      "hasStyle": true,
      "hasBasis": true,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "cache",
      "label": "Cache hit rate",
      "description": "Share of input tokens served from the prompt cache. Turn = latest response, Σ = whole session. Higher is cheaper and faster.",
      "modes": ["both", "turn", "session"],
      "hasStyle": true,
      "hasBasis": false,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "quota",
      "label": "Plan quota",
      "description": "Your plan's rolling 5-hour limit (and optionally the weekly one), used or left, and when it resets. Hidden on API-key billing, where Claude Code reports no limits.",
      "modes": ["5h+reset", "5h", "5h+7d", "5h+7d+reset", "bar"],
      "hasStyle": true,
      "hasBasis": true,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    },
    {
      "id": "account",
      "label": "Account",
      "description": "Signed-in Claude account: the email's name part, the full email, an alias you set, or the profile name, optionally with the plan or organization. Hidden without a signed-in account.",
      "modes": ["user", "email", "alias", "display"],
      "hasStyle": true,
      "hasBasis": false,
      "extras": ["off", "plan", "org"],
      "hasIcon": true,
      "hasAliases": true
    },
    {
      "id": "slot",
      "label": "Project slot",
      "description": "Text your project puts in .claude/statusline.json, one segment per entry. Hidden when the project has none.",
      "modes": ["project"],
      "hasStyle": false,
      "hasBasis": false,
      "extras": [],
      "hasIcon": false,
      "hasAliases": false
    }
  ],
  "cases": [
    {
      "text": null,
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{ not json",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "[]",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "\"text\"",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "﻿{\"style\":\"emoji\",\"modules\":[{\"id\":\"dir\"}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"text\",\"separator\":\"dot\",\"links\":false}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "text",
        "separator": "dot",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "text"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "text",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"bogus\",\"separator\":\"bogus\",\"links\":0}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"quota\",\"mode\":\"5h\",\"basis\":\"left\",\"bar\":\"braille\"},{\"id\":\"quota\"},{\"id\":\"nope\"},7,null]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h",
            "style": "symbol",
            "basis": "left",
            "bar": "braille"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"emoji\",\"modules\":[{\"id\":\"context\",\"mode\":\"bar\",\"bar\":\"line\"},{\"id\":\"cache\",\"mode\":\"x\"}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"model\",\"preset\":\"name\"},{\"id\":\"context\",\"preset\":\"emoji\"},{\"id\":\"cache\",\"preset\":\"turn-text\"}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "name"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "turn",
            "style": "text"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"remaining\",\"preset\":\"emoji\"},{\"id\":\"account\",\"enabled\":false}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"dir\",\"enabled\":\"yes\",\"style\":\"text\"},{\"id\":\"branch\",\"enabled\":0}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"enabled\":true,\"mode\":\"alias\",\"extra\":\"plan\",\"icon\":true,\"aliases\":{\"id-1\":\"  work  \",\"id-2\":\"\",\"id-3\":7,\"id-4\":\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\",\"id-5\":\"li\u0007ne\"}}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"name\",\"extra\":\"bogus\",\"icon\":\"yes\",\"aliases\":[\"x\"]}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"display\",\"extra\":\"org\",\"icon\":false,\"aliases\":null}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "display",
            "style": "symbol",
            "extra": "org",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"preset\":\"emoji\"}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": null,
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{ not json",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "[]",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "\"text\"",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "﻿{\"style\":\"emoji\",\"modules\":[{\"id\":\"dir\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"text\",\"separator\":\"dot\",\"links\":false}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "text",
        "separator": "dot",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "text"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "text",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"bogus\",\"separator\":\"bogus\",\"links\":0}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"quota\",\"mode\":\"5h\",\"basis\":\"left\",\"bar\":\"braille\"},{\"id\":\"quota\"},{\"id\":\"nope\"},7,null]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h",
            "style": "symbol",
            "basis": "left",
            "bar": "braille"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"emoji\",\"modules\":[{\"id\":\"context\",\"mode\":\"bar\",\"bar\":\"line\"},{\"id\":\"cache\",\"mode\":\"x\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"model\",\"preset\":\"name\"},{\"id\":\"context\",\"preset\":\"emoji\"},{\"id\":\"cache\",\"preset\":\"turn-text\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "name"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "turn",
            "style": "text"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"remaining\",\"preset\":\"emoji\"},{\"id\":\"account\",\"enabled\":false}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"dir\",\"enabled\":\"yes\",\"style\":\"text\"},{\"id\":\"branch\",\"enabled\":0}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"enabled\":true,\"mode\":\"alias\",\"extra\":\"plan\",\"icon\":true,\"aliases\":{\"id-1\":\"  work  \",\"id-2\":\"\",\"id-3\":7,\"id-4\":\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\",\"id-5\":\"li\u0007ne\"}}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"name\",\"extra\":\"bogus\",\"icon\":\"yes\",\"aliases\":[\"x\"]}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"display\",\"extra\":\"org\",\"icon\":false,\"aliases\":null}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "display",
            "style": "symbol",
            "extra": "org",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"preset\":\"emoji\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_MODEL": "0",
        "CLAUDE_STATUSLINE_ASCII_BAR": "off"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": null,
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{ not json",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "[]",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "\"text\"",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "﻿{\"style\":\"emoji\",\"modules\":[{\"id\":\"dir\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"text\",\"separator\":\"dot\",\"links\":false}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "text",
        "separator": "dot",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "text"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "text",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "text",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"bogus\",\"separator\":\"bogus\",\"links\":0}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": false,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"quota\",\"mode\":\"5h\",\"basis\":\"left\",\"bar\":\"braille\"},{\"id\":\"quota\"},{\"id\":\"nope\"},7,null]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h",
            "style": "symbol",
            "basis": "left",
            "bar": "braille"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"style\":\"emoji\",\"modules\":[{\"id\":\"context\",\"mode\":\"bar\",\"bar\":\"line\"},{\"id\":\"cache\",\"mode\":\"x\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "emoji",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "emoji"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "emoji"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"model\",\"preset\":\"name\"},{\"id\":\"context\",\"preset\":\"emoji\"},{\"id\":\"cache\",\"preset\":\"turn-text\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "name"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "percent",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "turn",
            "style": "text"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"remaining\",\"preset\":\"emoji\"},{\"id\":\"account\",\"enabled\":false}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "emoji",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"dir\",\"enabled\":\"yes\",\"style\":\"text\"},{\"id\":\"branch\",\"enabled\":0}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "dir",
            "enabled": true,
            "style": "text"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"enabled\":true,\"mode\":\"alias\",\"extra\":\"plan\",\"icon\":true,\"aliases\":{\"id-1\":\"  work  \",\"id-2\":\"\",\"id-3\":7,\"id-4\":\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\",\"id-5\":\"li\u0007ne\"}}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "model",
            "enabled": true,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": true,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": true,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": true,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": true,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"name\",\"extra\":\"bogus\",\"icon\":\"yes\",\"aliases\":[\"x\"]}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"mode\":\"display\",\"extra\":\"org\",\"icon\":false,\"aliases\":null}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "display",
            "style": "symbol",
            "extra": "org",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"modules\":[{\"id\":\"account\",\"preset\":\"emoji\"}]}",
      "env": {
        "CLAUDE_STATUSLINE_ACCOUNT": "yes"
      },
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "account",
            "enabled": true,
            "mode": "user",
            "style": "emoji",
            "extra": "off",
            "icon": false,
            "aliases": {}
          },
          {
            "id": "model",
            "enabled": false,
            "mode": "full"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "slot",
            "enabled": false
          }
        ]
      }
    },
    {
      "text": "{\"version\":2,\"modules\":[{\"id\":\"slot\",\"enabled\":true},{\"id\":\"model\",\"enabled\":true,\"mode\":\"name\"}]}",
      "env": {},
      "expected": {
        "version": 2,
        "style": "symbol",
        "separator": "auto",
        "links": true,
        "modules": [
          {
            "id": "slot",
            "enabled": true
          },
          {
            "id": "model",
            "enabled": true,
            "mode": "name"
          },
          {
            "id": "dir",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "branch",
            "enabled": false,
            "style": "symbol"
          },
          {
            "id": "context",
            "enabled": false,
            "mode": "bar",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "cache",
            "enabled": false,
            "mode": "both",
            "style": "symbol"
          },
          {
            "id": "quota",
            "enabled": false,
            "mode": "5h+reset",
            "style": "symbol",
            "basis": "used",
            "bar": "block"
          },
          {
            "id": "account",
            "enabled": false,
            "mode": "user",
            "style": "symbol",
            "extra": "off",
            "icon": false,
            "aliases": {}
          }
        ]
      }
    }
  ]
}`;

let currentPath = [];
let currentTheme = loadPref("theme", ["dark", "light"], "dark");
let currentStyle = document.documentElement.dataset.style;

const THEMES = {
    dark: {
        base: "#1e1e2e",
        text: "#cdd6f4",
        green: "#a6e3a1",
        blue: "#89b4fa",
        mauve: "#cba6f7",
        peach: "#fab387",
        teal: "#94e2d5",
        surface0: "#313244",
        overlay0: "#6c7086",
        red: "#f38ba8",
        yellow: "#f9e2af"
    },
    light: {
        base: "#fdf6e3",
        text: "#4c4f69",
        green: "#40a02b",
        blue: "#1e66f5",
        mauve: "#8839ef",
        peach: "#fe640b",
        teal: "#179299",
        surface0: "#ccd0da",
        overlay0: "#9ca0b0",
        red: "#d20f39",
        yellow: "#df8e1d"
    }
};

const RETRO_THEMES = {
    dark: {
        base: "#0d0904",
        text: "#ffc266",
        green: "#a8ff7a",
        blue: "#ffdb8a",
        mauve: "#ff9d3c",
        peach: "#ff6a3d",
        teal: "#ffd27a",
        surface0: "#2b1e0c",
        overlay0: "#9a7438",
        red: "#ff5b4a",
        yellow: "#ffe08a"
    },
    light: {
        base: "#f2e9d6",
        text: "#2a1d0e",
        green: "#2f6b2a",
        blue: "#1d4f7a",
        mauve: "#a8401a",
        peach: "#b8501d",
        teal: "#2d6a6a",
        surface0: "#d9cbad",
        overlay0: "#8a7656",
        red: "#a3241a",
        yellow: "#8a5a10"
    }
};

function getThemeColors() {
    return (currentStyle === "retro" ? RETRO_THEMES : THEMES)[currentTheme];
}

function applyTheme(theme) {
    if (!THEMES[theme]) return;

    document.documentElement.dataset.theme = theme;
    currentTheme = theme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", getThemeColors().base);
}

function applyStyle(style) {
    document.documentElement.dataset.style = style;
    currentStyle = style;
    applyTheme(currentTheme);
}

function applyLangAttribute() {
    document.documentElement.lang = currentLang === "pt" ? "pt-BR" : "en";
}

function getCurrentDir() {
    return getNode(currentPath);
}

function getNode(path) {
    let node = getFilesystem();
    for (const folder of path) {
        node = node[folder];
    }
    return node;
}

function isDir(node) {
    return node !== null && typeof node === "object";
}

function hasEntry(dir, name) {
    return isDir(dir) && Object.prototype.hasOwnProperty.call(dir, name);
}

// Resolve um caminho como "../skills", "~/about/me.txt" ou "/projects".
// Retorna { path, node } ou null se algum trecho não existir.
function resolvePath(target) {
    let path;
    let rest;

    if (target === "~" || target.startsWith("~/") || target.startsWith("/")) {
        path = [];
        rest = target.replace(/^~?\/*/, "");
    } else {
        path = [...currentPath];
        rest = target;
    }

    let node = getNode(path);

    for (const seg of rest.split("/")) {
        if (seg === "" || seg === ".") {
            if (!isDir(node)) return null;
            continue;
        }
        if (seg === "..") {
            if (!isDir(node)) return null;
            path.pop();
            node = getNode(path);
            continue;
        }
        if (!hasEntry(node, seg)) return null;
        node = node[seg];
        path.push(seg);
    }

    return { path, node };
}

function hasGlob(text) {
    return /[*?]/.test(text);
}

function globToRegex(pattern) {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    return new RegExp("^" + escaped.replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
}

// Expande um padrão como "*", "*.txt" ou "../skills/*" para os arquivos que casam.
// Retorna uma lista de { name, node } (name já com o prefixo de pasta digitado).
function expandGlob(pattern) {
    const slash = pattern.lastIndexOf("/");
    const dirPart = slash >= 0 ? pattern.slice(0, slash + 1) : "";
    const namePart = slash >= 0 ? pattern.slice(slash + 1) : pattern;

    const resolved = resolvePath(dirPart || ".");
    if (!resolved || !isDir(resolved.node)) return [];

    const regex = globToRegex(namePart);
    return Object.keys(resolved.node)
        .filter((name) => regex.test(name) && typeof resolved.node[name] === "string")
        .map((name) => ({ name: dirPart + name, node: resolved.node[name] }));
}

function getBrowser() {
    const ua = navigator.userAgent;

    if (ua.includes("Edg/")) return "Edge";
    if (ua.includes("OPR/") || ua.includes("Opera")) return "Opera";
    if (ua.includes("Chrome/") && !ua.includes("Edg/")) return "Chrome";
    if (ua.includes("Firefox/")) return "Firefox";
    if (ua.includes("Safari/") && !ua.includes("Chrome/")) return "Safari";
    if (ua.includes("MSIE") || ua.includes("Trident/")) return "Explorer";

    return "Any";
}

function getPath() {
    return currentPath.length === 0 ? "~" : "~/" + currentPath.join("/");
}

function getPrompt() {
    const c = getThemeColors();
    return `[[;${c.green};]guest@portfolio]:[[;${c.blue};]${getPath()}]$ `;
}

function refreshPrompt(term) {
    term.set_prompt(getPrompt());
    const windowPath = document.getElementById("window-path");
    if (windowPath) windowPath.textContent = getPath();
}

function cmdLink(text, cmd, color, needsArg) {
    const attrs = needsArg ? `{"data-cmd":"${cmd}","data-arg":"1"}` : `{"data-cmd":"${cmd}"}`;
    return `[[;${color || ""};;cmd-link;;${attrs}]${$.terminal.escape_brackets(text)}]`;
}

const MESSAGES = {
    pt: {
        help: [
            "",
            "Comandos disponíveis:",
            "---------------------",
            ...helpEntry("ls [pasta]", "Lista arquivos e pastas"),
            ...helpEntry("cd <pasta>", "Entra em uma pasta"),
            ...helpEntry("cat <arq...>", "Exibe um ou mais arquivos"),
            ...helpEntry("clear", "Limpa a tela"),
            ...helpEntry("help", "Mostra esta mensagem"),
            ...helpEntry("whoami", "Quem sou eu?"),
            ...helpEntry("pwd", "Diretório atual"),
            ...helpEntry("lang <pt|en>", "Altera o idioma"),
            ...helpEntry("theme <dark|light>", "Altera o tema"),
            ...helpEntry("style <default|retro>", "Altera o visual"),
            ...helpEntry("gui", "Abre a versão visual"),
            "",
            "Dicas:",
            "  'cd ..' volta uma pasta  |  'cd ../skills' usa caminhos relativos",
            "  'cat *' exibe todos os arquivos da pasta atual",
            ""
        ].join("\n"),
        cmdNotFound: (cmd) => `'${cmd}': comando não encontrado. Digite 'help' para ajuda.`,
        cdNotDir: (t) => `cd: '${t}' não é um diretório`,
        cdNotFound: (t) => `cd: '${t}' não encontrado`,
        catUsage: "cat: informe o nome do arquivo",
        catIsDir: (f) => `cat: '${f}' é um diretório`,
        catNotFound: (f) => `cat: '${f}' não encontrado`,
        catNoMatch: (p) => `cat: nenhum arquivo corresponde a '${p}' (dica: entre em uma pasta com 'cd')`,
        lsNotFound: (t) => `ls: '${t}' não encontrado`,
        langUsage: "Uso: lang <pt|en>\nIdioma atual: ",
        langChanged: (l) => `Idioma alterado para: ${l === "pt" ? "Português" : "English"}`,
        langInvalid: "Idioma inválido. Use: lang pt  ou  lang en",
        themeUsage: "Uso: Tema <dark|light>\nTema atual: ",
        themeChanged: (t) => `Tema alterado para: ${t}`,
        themeInvalid: "Tema inválido. Use: theme dark  ou  theme light",
        guiStarting: "Iniciando interface gráfica...",
        styleUsage: "Uso: style <default|retro>\nVisual atual: ",
        styleChanged: (s) => `Visual alterado para: ${s}`,
        styleInvalid: "Visual inválido. Use: style default  ou  style retro"
    },
    en: {
        help: [
            "",
            "Available commands:",
            "-------------------",
            ...helpEntry("ls [folder]", "List files and folders"),
            ...helpEntry("cd <folder>", "Enter a folder"),
            ...helpEntry("cat <file...>", "Display one or more files"),
            ...helpEntry("clear", "Clear the screen"),
            ...helpEntry("help", "Show this message"),
            ...helpEntry("whoami", "Who am I?"),
            ...helpEntry("pwd", "Current directory"),
            ...helpEntry("lang <pt|en>", "Change language"),
            ...helpEntry("theme <dark|light>", "Change theme"),
            ...helpEntry("style <default|retro>", "Change the look"),
            ...helpEntry("gui", "Open the visual version"),
            "",
            "Tips:",
            "  'cd ..' goes back one folder  |  'cd ../skills' uses relative paths",
            "  'cat *' displays every file in the current folder",
            ""
        ].join("\n"),
        cmdNotFound: (cmd) => `'${cmd}': command not found. Type 'help' for help.`,
        cdNotDir: (t) => `cd: '${t}' is not a directory`,
        cdNotFound: (t) => `cd: '${t}' not found`,
        catUsage: "cat: specify a file name",
        catIsDir: (f) => `cat: '${f}' is a directory`,
        catNotFound: (f) => `cat: '${f}' not found`,
        catNoMatch: (p) => `cat: no files match '${p}' (tip: enter a folder with 'cd')`,
        lsNotFound: (t) => `ls: '${t}' not found`,
        langUsage: "Usage: lang <pt|en>\nCurrent language: ",
        langChanged: (l) => `Language changed to: ${l === "pt" ? "Português" : "English"}`,
        langInvalid: "Invalid language. Use: lang pt  or  lang en",
        themeUsage: "Usage: theme <dark|light>\nCurrent theme: ",
        themeChanged: (t) => `Theme changed to: ${t}`,
        themeInvalid: "Invalid theme. Use: theme dark  or  theme light",
        guiStarting: "Starting graphical interface...",
        styleUsage: "Usage: style <default|retro>\nCurrent look: ",
        styleChanged: (s) => `Look changed to: ${s}`,
        styleInvalid: "Invalid look. Use: style default  or  style retro"
    }
};

function msg() {
    return MESSAGES[currentLang];
}

function printFile(term, text) {
    const content = fitContent(text);

    if (!content.includes("{{loading}}")) {
        term.echo(content);
        return;
    }

    for (const line of content.split("\n")) {
        if (line.includes("{{loading}}")) {
            // saída raw é HTML: escapa o texto e preserva a indentação
            const before = $("<div>").text(line.replace("{{loading}}", "")).html()
                .replace(/^ +/, (spaces) => "&nbsp;".repeat(spaces.length));
            term.echo(before + '<span class="terminal-spinner"></span>', {raw: true});
        } else {
            term.echo(line);
        }
    }
}

const COMMANDS = {

    help: function(term) {
        term.echo(fitContent(msg().help));
    },

    ls: function(term, args) {
        let dir = getCurrentDir();
        let path = currentPath;

        if (args && args.length > 0) {
            const resolved = resolvePath(args[0]);
            if (!resolved) {
                term.error(msg().lsNotFound(args[0]));
                return;
            }
            if (!isDir(resolved.node)) {
                term.echo(args[0]);
                return;
            }
            dir = resolved.node;
            path = resolved.path;
        }

        const entries = Object.keys(dir);
        const c = getThemeColors();
        const base = args && args.length > 0 ? args[0].replace(/\/*$/, "/") : "";
        const items = path.length > 0 ? [cmdLink("../", `cd ${base}..`, c.overlay0)] : [];

        for (const entry of entries) {
            if (isDir(dir[entry])) {
                items.push(cmdLink(`${entry}/`, `cd ${base}${entry}`, c.blue));
            } else {
                items.push(cmdLink(entry, `cat ${base}${entry}`));
            }
        }
        term.echo(items.join(IS_SMALL ? "\n" : "  "));
    },

    cd: function(term, args) {
        if (!args || args.length === 0) {
            currentPath = [];
            refreshPrompt(term);
            return;
        }

        const target = args[0];
        const resolved = resolvePath(target);

        if (resolved && isDir(resolved.node)) {
            currentPath = resolved.path;
            refreshPrompt(term);
        } else if (resolved) {
            term.error(msg().cdNotDir(target));
        } else {
            term.error(msg().cdNotFound(target));
        }
    },

    cat: function(term, args) {
        if (!args || args.length === 0) {
            term.error(msg().catUsage);
            return;
        }

        const c = getThemeColors();
        const showNames = args.length > 1 || args.some(hasGlob);
        let printed = 0;

        function print(name, node) {
            if (showNames) {
                if (printed > 0) term.echo("");
                term.echo(`[[;${c.mauve};]==> ${$.terminal.escape_brackets(name)} <==]`);
            }
            printFile(term, node);
            printed++;
        }

        for (const arg of args) {
            if (hasGlob(arg)) {
                const matches = expandGlob(arg);
                if (matches.length === 0) term.error(msg().catNoMatch(arg));
                matches.forEach((file) => print(file.name, file.node));
                continue;
            }

            const resolved = resolvePath(arg);
            if (!resolved) {
                term.error(msg().catNotFound(arg));
            } else if (isDir(resolved.node)) {
                term.error(msg().catIsDir(arg));
            } else {
                print(arg, resolved.node);
            }
        }
    },

    pwd: function(term) {
        term.echo(getPath());
    },

    whoami: function(term) {
        term.echo("guest");
    },

    clear: function(term) {
        term.clear();
    },

    lang: function(term, args) {
        if (!args || args.length === 0) {
            const current = currentLang === "pt" ? "Português" : "English";
            term.echo(msg().langUsage + current);
            return;
        }

        const lang = args[0].toLowerCase();

        if (lang === "pt" || lang === "en") {
            currentPath = [];
            currentLang = lang;
            savePref("lang", lang);
            applyLangAttribute();
            refreshPrompt(term);
            term.echo(msg().langChanged(lang));
        } else {
            term.error(msg().langInvalid);
        }
    },

    theme: function(term, args) {
        if (!args || args.length === 0) {
            term.echo(msg().themeUsage + currentTheme)
            return;
        }

        const theme = args[0].toLowerCase();

        if (THEMES[theme]) {
            applyTheme(theme);
            savePref("theme", theme);
            refreshPrompt(term);
            term.echo(msg().themeChanged(theme));
        } else {
            term.error(msg().themeInvalid);
        }
    },

    style: function(term, args) {
        if (!args || args.length === 0) {
            term.echo(msg().styleUsage + currentStyle);
            return;
        }

        const style = args[0].toLowerCase();

        if (style === "default" || style === "retro") {
            applyStyle(style);
            savePref("style", style);
            refreshPrompt(term);
            term.echo(msg().styleChanged(style));
        } else {
            term.error(msg().styleInvalid);
        }
    },

    gui: function(term) {
        const c = getThemeColors();
        const width = IS_SMALL ? 16 : 24;
        const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        function bar(i) {
            const filled = "█".repeat(i) + "░".repeat(width - i);
            return `[[;${c.mauve};][${filled}\\]] ${Math.round(i / width * 100)}%`;
        }

        async function launch() {
            term.pause();
            term.echo(bar(0));
            for (let i = 1; i <= width; i++) {
                await delay(28);
                term.update(-1, bar(i));
            }
            term.echo(`[[;${c.green};][ OK \\]] ${msg().guiStarting}`);
            await delay(450);
            window.location.href = "landing.html?style=" + currentStyle;
        }

        launch();
    },
};

COMMANDS.web = COMMANDS.gui;
COMMANDS.recruiter = COMMANDS.gui;

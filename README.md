# Marpic

**Gerenciador de clipboard + ferramenta de captura de tela** para Windows, macOS e Linux.

![License](https://img.shields.io/badge/licença-MIT-blue)
![Plataformas](https://img.shields.io/badge/plataformas-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Versão](https://img.shields.io/badge/versão-0.1.0-green)
![Electron](https://img.shields.io/badge/Electron-44-47848f?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)

**[English](README.en.md)** | **Português** | **[中文](README.zh-CN.md)**

---

Dois apps em um só: tudo que você copia fica guardado num histórico pesquisável, e todo screenshot que você tira cai automaticamente nesse mesmo histórico. Inspirado no [Pasta](https://apps.apple.com/app/pasta-clipboard-manager/id1438389787) (clipboard) e no [Lightshot](https://app.prntscr.com/) (screenshots), reconstruídos de forma livre e open source.

![Histórico do Marpic](docs/screenshots/history.png)

## Por que Marpic?

- **Apertou Print → salvou → recuperou.** O screenshot copiado vira um item do histórico do clipboard na hora. Nada de procurar arquivo perdido em pasta.
- **Painel perto do cursor.** `Ctrl+Alt+V` abre o histórico onde você está trabalhando; `Enter` cola de volta no app anterior.
- **Editor de screenshot completo.** Seleção com dimensões ao vivo, setas, retângulos, marcador, texto, blur — estilo Lightshot.
- **Code Shot.** Emoldura o recorte numa janela estilo macOS com gradiente de fundo (estética ray.so/carbon) — perfeito para compartilhar código.
- **Local-first e privado.** Tudo em SQLite na sua máquina. Sem conta, sem sync, sem telemetria.

## Funcionalidades

### 📋 Clipboard

- Histórico automático de tudo que é copiado: **texto, URL, e-mail, cor, imagem, screenshot e arquivo**
- **Grid com separação por dia** (Hoje/Ontem/data) e sidebar com filtros por **app de origem**, **tipo**, **favoritos** e **coleções** criadas por você
- **Busca** por conteúdo, app, tipo e título da janela — com sinônimos (`photo` acha imagens, `password` acha senhas)
- **Senhas ofuscadas**: gerenciadores de senha são detectados, o conteúdo fica mascarado e só aparece segurando `Alt`
- Preview com `Espaço`, menu de contexto (copiar, copiar como texto puro, colar, abrir, mostrar na pasta, deletar) e **undo/redo de deleções**
- Ícone na bandeja com pausa da captura, limpeza de histórico e atalhos visíveis ao lado de cada ação

### 📸 Screenshot

- Overlay fullscreen **por monitor** com fade animado e área selecionada em brilho pleno
- Seleção com **badge de dimensões ao vivo** (`560×360`), mover/redimensionar em 8 zonas, duplo clique = tela inteira, setas movem 1px, `Shift+setas` redimensiona
- Ferramentas: **lápis, linha, seta, elipse, retângulo, marcador, texto, blur e seletor de cor** (espessura via scroll ou `Ctrl +/-`)
- Ações: **Salvar** PNG, **Copiar** (vai pro clipboard *e* pro histórico), **Imprimir** e **Code Shot**

![Editor de screenshot](docs/screenshots/overlay.png)

### 🪟 Window Shot

`Alt+PrintScreen` abre um picker com **miniaturas ao vivo das janelas abertas** — escolha uma e ela é capturada em resolução plena, já pré-selecionada no editor.

![Window Shot](docs/screenshots/winshot.png)

### ⚙️ Preferências

**Iniciar com o sistema** (Login Items no macOS, registro Run no Windows), atalhos reconfiguráveis com recorder (clique e pressione a nova combinação), limite de histórico por quantidade, e mais por vir.

![Preferências](docs/screenshots/settings.png)

## Atalhos

| Atalho (Windows/Linux) | Atalho (macOS) | Ação |
|---|---|---|
| `Ctrl+Alt+V` | `⌘⌥V` | Abrir/fechar o painel de histórico |
| `PrintScreen` | `⌘⇧9` | Capturar tela (overlay de seleção) |
| `Alt+PrintScreen` | `⌘⇧8` | Capturar janela (Window Shot) |
| `Ctrl+1–9` | `⌘1–9` | Copiar item na posição (dentro do painel) |
| `Ctrl+F` | `⌘F` | Buscar |
| `Ctrl+L` | `⌘L` | Favoritar item |
| `Ctrl+Backspace` | `⌘⌫` | Deletar item |
| `Espaço` | `Espaço` | Preview do item |
| `Enter` | `Enter` | Ação padrão (copiar/colar) |
| `Esc` | `Esc` | Fechar painel / cancelar captura |

Todos os atalhos globais são reconfiguráveis nas Preferências.

## Instalação

Baixe o instalador da aba [**Releases**](https://github.com/marpe11/marpic/releases):

| Plataforma | Arquivo |
|---|---|
| Windows | `Marpic Setup x.y.z.exe` (x64 e arm64) |
| macOS | `.dmg` |
| Linux | `.AppImage` / `.deb` |

Ou gere o seu a partir do código-fonte:

```bash
npm install
npm run dist   # gera o instalador em dist/
```

## Desenvolvimento

```bash
npm install        # instala dependências (+ rebuild do better-sqlite3)
npm run dev        # electron-vite dev com hot reload
npm run typecheck  # checagem de tipos (node + web)
npm run build      # build de produção em out/
npm run dist       # empacota com electron-builder em dist/
```

### Stack

| Camada | Escolha |
|---|---|
| Framework | Electron + electron-vite + TypeScript |
| UI | React 18, CSS próprio (dark, estilo Pasta) |
| Persistência | better-sqlite3 (WAL) + blobs em disco |
| Captura de tela | `desktopCapturer` (nativo nas 3 plataformas) |
| Distribuição | electron-builder (NSIS / dmg / AppImage) |

### Estrutura

```
marpic/
├── docs/                  # especificação (SPEC.md) + engenharia reversa
├── src/
│   ├── main/              # processo principal (Node)
│   │   ├── clipboard/     # watcher, classificador, filtros
│   │   ├── storage/       # SQLite, blobs, migrações
│   │   ├── screenshot/    # captura, overlays por display, window shot
│   │   ├── windows/       # janela principal, overlays, settings
│   │   ├── tray.ts        # ícone na bandeja
│   │   └── shortcuts.ts   # atalhos globais
│   ├── preload/           # ponte IPC (window.marpic)
│   └── renderer/
│       ├── history/       # painel do histórico (React)
│       ├── overlay/       # editor de screenshot (React)
│       ├── winshot/       # picker de janelas (React)
│       └── settings/      # preferências (React)
└── scripts/               # probes e2e e geradores de screenshots
```

Os prints deste README são gerados de forma reproduzível (sem depender da tela real) com:

```bash
npx electron scripts/readme-shots-history.js
npx electron scripts/readme-shots-overlay.js
```

## Roadmap (fase 2)

- Upload para serviço de imagens próprio + compartilhamento por URL
- Busca reversa de imagem no Google
- Sync opcional entre máquinas

## Licença

[MIT](LICENSE)

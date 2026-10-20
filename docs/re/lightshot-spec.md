# Lightshot Screenshot (macOS) v2.22 — Especificação de Reengenharia

Documento produzido por **engenharia reversa estática** do binário
`/Applications/Lightshot Screenshot.app/Contents/MacOS/Lightshot Screenshot`
(x86_64, Mach-O, build 2019, SDK macOS 10.14, Xcode 10G8, bundle id
`com.skillbrains.lightshot`, versão 2.22 build 32, copyright Skillbrains
2009–2019). Objetivo: base completa para reimplementação cross-platform.

Métodos usados: `otool -oV` (dump completo de classes/métodos ObjC),
`strings -a`, `otool -tvV` (disassembly com resolução de seletores/cfstrings),
decodificação do `MainMenu.nib` via REA (`decode-interface-builder`),
`plutil`, `codesign --entitlements`, leitura de constantes float/double em
`__TEXT,__const`. Toda afirmação abaixo cita a evidência (classe, método,
string ou constante) que a sustenta.

---

## 1. Identidade e empacotamento

- App agent (sem Dock icon): `LSUIElement = true`. Vive na **barra de menus**
  (ícone `icon_18_black.tiff` / `icon_18_white.tiff`, classe
  `StatusBarIconView`).
- `NSMainNibFile = MainMenu` — todo o UI estático (menus, painéis About /
  Login / Uploading / Preferences) está em `Base.lproj/MainMenu.nib`.
- Sandboxed: `com.apple.security.app-sandbox`, `files.user-selected.read-write`,
  `network.client`, `print`. **Sem** entitlement de acessibilidade.
- ATS: exceções HTTP inseguras para `api.prntscr.com`, `upload.prntscr.com`,
  `prntscr.com`, `imgur-apiv3.p.mashape.com`, `www.google-analytics.com`
  (TLS mínimo 1.0/1.1 — serviços legados em HTTP).
- `LSMinimumSystemVersion = 10.7`; `NSHighResolutionCapable = true` (Retina).
- Mínimo de dependências: apenas frameworks do sistema (Cocoa, Carbon —
  para hotkey global via `RegisterEventHotKey`, QuartzCore, CoreData).
- Bibliotecas de terceiros embutidas (visíveis nos símbolos):
  **MASShortcut** (hotkey global + recorder), **JSONModel/JSONHTTPClient/JSONAPI**
  (networking JSON-RPC).

## 2. Arquitetura inferida (mapa de classes)

| Classe | Superclasse | Papel |
|---|---|---|
| `AppDelegate` | NSObject | Orquestra tudo: hotkey, menu, status bar, telas, painéis |
| `ScreenshotView` | NSView | Overlay fullscreen por tela: captura, seleção, desenho, teclado |
| `ScreenshotSelection` | NSObject | Modelo+render da seleção: retângulo, badge de tamanho, cursores |
| `ScreenshotToolbar` | NSView | Base das barras de botões |
| `MainToolbar` | ScreenshotToolbar | Barra horizontal de ações (7 botões, 218×29 pt) |
| `DrawToolbar` | ScreenshotToolbar | Barra vertical de ferramentas (9 botões, 29×237 pt) |
| `ShareToolbar` | ScreenshotToolbar | Barra de compartilhamento social (4 botões, 84×24 pt) |
| `ToolbarsController` | NSObject | Posiciona as 3 barras ao redor da seleção |
| `ScreenshotActions` | NSObject | Ações: save/copy/print/upload/search/share/email/edit |
| `TextField` | NSTextField | Campo de texto da ferramenta "text" (arrastável, zoom de fonte) |
| `PanelBar` | NSPanel | Painel flutuante "Uploading"/link pós-upload (354×36 pt) |
| `AboutPanel` | NSPanel | Janela About (445×187 pt) |
| `LoginPanel` | NSPanel | Janela de login (296×87 pt) |
| `StatusBarIconView` | NSControl | Ícone da barra de menus (clique esq./dir.) |
| `prntscrcom` | NSObject | Fachada do serviço: upload, login, galeria, ações online |
| `PrntscrUploader` | (categoria de ImageUploader) | Upload multipart p/ prntscr.com |
| `ImgurUploader` / `ImgurUploaderv3` | idem | Uploaders Imgur v2/v3 (legado/alternativo, não expostos no UI) |
| `ImageUploader` | NSObject | Base NSURLConnection de upload com delegate |
| `PrntscrApi10Async` | NSObject | Cliente JSON-RPC `api.prntscr.com/v1.1/` |
| `GoogleAnalytics` | NSObject | Analytics legado (`__utm.gif`, UA-31173726-1) |
| `InstallerHelper` | NSObject | `copyToApplicationsFolder`, login item — **código morto** nesta build (não é chamado de nenhum ponto do `__text`) |
| `Common` | NSObject | Utilitários: UUID, md5, notificações, nome de arquivo temporário |
| `MASShortcut*` | — | Hotkey global (Carbon `RegisterEventHotKey`) + view de gravação |
| Categorias NSImage | — | `cropToRect`, `cropToRect_lowres:`, `cropToRect_hires:`, `cropToRect_hires_downscale:`, `saveAsPngWithName:`, `saveAsJpgWithName:`, `createThumb:` |
| Categorias NSString/NSAttributedString | — | `Geometrics`: medir texto (`sizeForWidth:height:font:` etc.) |

Padrão geral: um `NSWindow` borderless fullscreen **por monitor**
(`startForScreen:` iterando `[NSScreen screens]`), cada um com um
`ScreenshotView` que desenha o screenshot congelado daquele display.

## 3. Fluxo de captura

### 3.1 Gatilhos
1. **Hotkey global** — registrada via Carbon `RegisterEventHotKey` pela
   biblioteca MASShortcut, chave de UserDefaults `GlobalShortcut`
   (`+[MASShortcut registerGlobalShortcutWithUserDefaultsKey:handler:]`,
   handler chama `startScreenshot:`).
   **Default: ⌘⇧9** (evidência: em `applicationDidFinishLaunching:`,
   se `shortcutValue` não existir, chama
   `shortcutWithKeyCode:25 modifierFlags:0x120000` → keyCode 25 = "9",
   0x120000 = Cmd+Shift).
2. **Menu da barra de status** — item "Take screenshot"
   (`takeScreenshotClicked:`).
3. **Dock menu** — "Take screenshot" (`startScreenshot:`).

Reentrância: se já houver captura ativa (`screenshotStarted`) e o painel de
upload estiver visível, `startScreenshot:` chama `shakeWindow:` (sacode o
painel) em vez de abrir outra captura.

### 3.2 Criação do overlay
`startScreenshot:` → para cada `NSScreen`: `startForScreen:` cria janela
fullscreen com `ScreenshotView` (frame = screen.frame, chave
`NSScreenNumber`). Em seguida a janela da **tela sob o cursor**
(`getActiveScreen` via `deviceDescription[@"NSScreenNumber"]`) recebe
`makeKeyAndOrderFront:`. Ou seja: **multi-monitor nativo**, cada tela tem seu
próprio overlay.

### 3.3 Captura da imagem
`-[ScreenshotView createScreenShot]`: `CGDisplayCreateImage(displayID)` →
`NSImage` do tamanho da tela (`lockFocus`/`CGContextDrawImage`,
`NSImageInterpolation` médio). A imagem é **congelada** no momento do disparo.

## 4. Overlay de seleção (UX)

Renderização em `-[ScreenshotView drawRect:]`:

- **Dimming**: o screenshot inteiro é desenhado com
  `drawInRect:fromRect:operation:fraction:` e **fraction = 0.5** (constante
  double `0.5` em `__const`, usada em `0x100007306`) — a tela fica a 50% de
  brilho. Dentro da seleção, a mesma região é redesenhada com **fraction =
  1.0** (`0x100007404`) — a área selecionada aparece em brilho pleno.
  Não há lupa/zoom e não há escurecimento extra (é alpha sobre o desktop).
- **Borda da seleção**: `-[ScreenshotSelection draw:]` usa `NSBezierPath`
  com `setLineDash:count:phase:` (borda tracejada), branco/preto
  (`whiteColor`, `blackColor`).
- **Badge de tamanho**: `drawSizeBadge` desenha `size_icon.tiff` +
  `size_badge.tiff` com texto `@"%dx%d"` em fonte **Arial**
  (`fontWithName:@"Arial"`), posição calculada por `getOriginForBadge:`.
  Dimensões da seleção exibidas ao vivo. (As constantes 14.0/4.0/10.0/5.0
  na função indicam paddings/offsets do badge.)
- **Cursores** (`setCursorRects`/`resetCursorRects`): `crosshairCursor`
  fora da seleção; `openHandCursor`/`closedHandCursor` ao mover a seleção;
  `resizeLeftCursor`/`resizeRightCursor`/`resizeUpCursor`/`resizeDownCursor`
  nas bordas (8 ações de resize possíveis — `getResizeActionByPoint:`
  compara com 8).
- **Toolbar de ferramentas e ações**: ver §5/§6; `ToolbarsController`
  calcula posições (`getMainToolbarPosition:andType:`,
  `getDrawToolbarPosition:andType:`, `getShareToolbarPosition:andType:`) ao
  redor do retângulo da seleção (`rectInsideScreen:` evita sair da tela) e
  as move a cada mudança (`moveToolbarsForSelection:`).

### 4.1 Interações de mouse na seleção
- Arrastar em área vazia: cria nova seleção (`startNewSelection`, apenas se
  `clickCount == 1`).
- **Duplo clique: seleciona a tela inteira**
  (`clickCount != 1` → `toggleFullscreenSelection`).
- Arrastar dentro da seleção: move (`_movingSelection`,
  `_selectionOriginalRectBeforeMoving`).
- Arrastar nas bordas: redimensiona (`_selectionResize`, `_selectionAnchorPoint`,
  `proccessSelectionMovingnSizingForLocation:` — sic, com typo no nome).
- `hideSelection` / `startNewSelection` descartam a seleção atual.

### 4.2 Teclado no overlay (`-[ScreenshotView keyDown:]`)

Ordem: primeiro delega a `-[MainToolbar processKeyDown:]` (atalhos de ação,
§6); se não tratado:

| Tecla | Ação | Evidência |
|---|---|---|
| **Esc** (53) | Se há ferramenta de desenho ativa: solta a ferramenta (`setDrawingTool:-1`, `NSCursor unhide`); senão: cancela tudo (`+[ScreenshotView hideAllScreenshotViews]`) | `cmpl $0x35`, `0x1000055eb` |
| **⌘A** ou **⌘F** (0, 3) | `toggleFullscreenSelection` (selecionar tela inteira) | `cmpl $0x3`/keyCode 0, requer Cmd (bit 20 de modifierFlags) |
| **Setas** (123–126) | Move a seleção 1 px; **2 px** quando em auto-repeat (`isARepeat` → parâmetro `fast:`; constantes double `1.0`/`2.0`) | `moveSelection:withFlags:fast:` |
| **Shift+Setas** | **Redimensiona** a seleção (bit 17 = Shift muda o caminho do cálculo: altera width/height em vez de origin), clampado aos bounds da tela | `btl $0x11` em `moveSelection:` |
| **⌘Z** (6) | `undo` — desfaz último traço; se a pilha esvaziar, deseleciona ferramenta | `cmpl $0x6`, `_undoStack count` |
| **⌘+ / ⌘−** (69/78, teclado numérico) | `adjustCurrentWidth:` ±1.0 — espessura do traço | `cmpl $0x45/$0x4e`, floats ±1.0 |
| **Scroll wheel** | `adjustCurrentWidth:` com `scrollingDeltaY` — espessura do traço; sobre o TextField, ajusta o tamanho da fonte | `scrollWheel:` em ambas classes |

Espessura do traço (`currentWidth`): default **3.0**, clamp **[3.0, 50.0]**
(constantes float `3.0`/`50.0` em `adjustCurrentWidth:`).

## 5. Ferramentas de edição (DrawToolbar)

Barra vertical 29×237 pt, 9 botões, fundo `draw_background.tiff`
(`-[DrawToolbar createButtons]`, array `[9@"NSImage"]`). Ordem exata
(cfstrings em sequência no binário):

1. **Pencil** (`draw_pencil`) — traço livre: `NSBezierPath` com
   `moveToPoint:`/`lineToPoint:` acumulado em `_drawingPath` durante o drag;
   `drawPencil` renderiza com `currentColor`/`currentWidth`.
2. **Line** (`draw_line`) — `drawLine:`: reta do ponto inicial ao atual.
3. **Arrow** (`draw_arrow`) — `drawArrow:`: reta + ponta com ângulo de
   **±π/16 (11,25°)** em relação à linha (constantes `π`, `±0.19635`),
   comprimento da ponta proporcional (fator 4.0).
4. **Ellipse** (`draw_ellipse`) — `drawEllipse:`: `bezierPathWithOvalInRect:`
   do retângulo inicial→atual.
5. **Rectangle** (`draw_rectangle`) — `drawRectangle:`: `bezierPathWithRect:`.
6. **Marker** (`draw_marker`) — `drawMarker`: marca-texto; cor com
   **alpha 0.3** (`colorWithDeviceRed:green:blue:alpha:` com constante
   `0.30000001` em `0x1000078ae`).
7. **Text** (`draw_text`) — clique cria/posiciona um `TextField`
   (NSTextField sem borda): fonte **Verdana**, tamanho default **24.0**,
   clamp **[10.0, 250.0]** com `ceilf` (`-[TextField adjustFontSize:]`,
   floats `10.0`/`250.0`, double `24.0` como `defaultSize`). O campo é
   **arrastável** (`_textDragoffset`, cursores openHand/closedHand),
   redimensiona sozinho (`resizeView`, `boundingRectForFont`), cor =
   `currentColor` (`setTextColor:`). Enter/Tab confirmam
   (`insertNewline:`/`insertTab:` via `doCommandBySelector:`), **Esc cancela**
   (`cancelOperation:`). Ao confirmar, o texto é rasterizado na imagem
   (`drawText`) e o campo some.
8. **Color** (`draw_color`) — `btnColorClick:` abra o **NSColorPanel**
   (`sharedColorPanel`, `setColor: currentColor`, `orderFrontRegardless`,
   nível de janela máximo `0x7fffffef` para flutuar sobre o overlay,
   target/action = `changeColor:`). `changeColor:` propaga para todas as
   telas (`setCurrentColorAllScreens:`) e **persiste** a cor arquivada em
   UserDefaults chave **`color`** (NSKeyedArchiver). Cor default: **vermelho**
   (`redColor` registrado via `registerDefaults:` em `initWithFrame:`).
9. **Undo** (`draw_undo`) — `btnUndoClick:` → `-[ScreenshotView undo]`:
   remove o último objeto da pilha `_undoStack` (`removeLastObject`) e
   repinta. Não há redo. `fixUndoState` mantém a pilha consistente ao
   iniciar novo traço.

Cada botão tem 3 estados visuais (`*_normal/_hover/_down.tiff`). Os traços
são acumulados como objetos num array e **rasterizados na imagem final** no
momento do crop/ação (`croppedImage` → `cropToRect*` conforme
`backingScaleFactor` e a preferência Retina, §9).

## 6. Barra principal de ações (MainToolbar)

Barra horizontal 218×29 pt, fundo `toolbar_background.tiff`, **7 botões**
(ordem exata das cfstrings em `createButtons` e da jump table de
`buttonClicked:`):

| # | Botão | Ação | Atalho (Cmd+) |
|---|---|---|---|
| 1 | `hor_upload` | Upload p/ prntscr.com → `btnUploadClick:` → `-[ScreenshotActions upload:]` | **⌘D** (keyCode 2) |
| 2 | `hor_share` | Abre/fecha a ShareToolbar (`btnShareClick:` → `setShareToolbarVisible:`) | — |
| 3 | `hor_search` | Busca reversa Google (`btnSearchClick:` → `googleSearch:`) | — |
| 4 | `hor_print` | Imprimir (`print:`) | **⌘P** (35) |
| 5 | `hor_copy` | Copiar p/ clipboard (`copyToPasteboard:`) | **⌘C** (8) |
| 6 | `hor_save` | Salvar em disco (`saveLocal:`) | **⌘S** (1) |
| 7 | `hor_close` | Cancelar/fechar (`btnCloseClick:` → `hideAllScreenshotViews`) | **⌘X** (7) |

(Evidência: `-[MainToolbar processKeyDown:]` exige Cmd — `btl $0x14` — e
despacha keyCodes 1→save, 2→upload, 7→close, 8→copy, 14→edit, 35→print;
jump table em `0x10000d668` decodificada.)

Observação: existe também `btnEditClick:` (atalho **⌘E**, keyCode 14) →
`-[ScreenshotActions edit:]` que abre `%@/edit` no browser — o **editor
online** do prntscr — mas não há botão "edit" entre os 7 ícones desta build;
a ação exige upload prévio (ver §8).

## 7. ShareToolbar (compartilhamento)

Barra 84×24 pt, fundo `share_background.tiff` (com variante invertida
`toolbarBackgroundInv` quando posicionada invertida), 4 botões
(`-[ShareToolbar createButtons]`):

1. **Facebook** — `https://facebook.com/sharer.php?u=Captured+on+my+Mac+via+@Light_shot+%@`
2. **Twitter** — `https://twitter.com/home?source=Lightshot+for+Mac&status=Captured+on+my+Mac+via+@Light_shot+%@%+`
3. **VK** — `https://vk.com/share.php?url=%@`
4. **Pinterest** — `https://pinterest.com/pin/create/button/?url=%@&media=%@/direct`

Todas exigem a URL pública da imagem → disparam upload se necessário
(ver §8.3). Existe ainda `sendEmail:` (`mailto:?subject=Screenshot&body=Screenshot:%%20%@`)
no código, sem botão visível nesta build.

## 8. Ações pós-captura — detalhes

Todas as ações operam sobre `croppedImage` (recorte final) e, ao final,
chamam `hideAllScreenshotViews` (fecha o overlay) — evidência: `print:`,
`copyToPasteboard:`, `saveLocal:` começam com `croppedImage` +
`hideAllScreenshotViews`.

### 8.1 Salvar (`saveLocal:`)
- `NSSavePanel` com `setCanCreateDirectories:YES`,
  `setAllowedFileTypes:@[@"png"]` — **somente PNG** nesta build (o código tem
  `saveAsJpgWithName:` mas o save panel só oferece png; JPG é usado apenas
  para o thumbnail de upload).
- Nome sugerido: `@"Screenshot at %@.png"` com data formatada
  `@"MMM dd HH-mm-ss"` (ex.: "Screenshot at Oct 20 14-33-05.png").
- Evento GA: `SaveToDisk`.

### 8.2 Copiar (`copyToPasteboard:`)
- `NSPasteboard generalPasteboard`, `declareTypes:` + `setData:forType:`
  (TIFF/PNG representation da imagem recortada). Evento GA: `Copy`.

### 8.3 Imprimir (`print:`)
- `NSPrintInfo sharedPrintInfo` com paginação horizontal/vertical ajustada,
  imagem **centralizada** (`setHorizontallyCentered`/`setVerticallyCentered`)
  e escalada (`setImageScaling:`); `NSPrintOperation` **sem** painel extra
  (`setShowsPrintPanel:` controlado), `setCanSpawnSeparateThread:YES`.
  Evento GA: `Print`.

### 8.4 Upload prntscr.com (`upload:`)
Ver §9. Evento GA: `SimpleUpload` + contadores `success_upload_<tag>` /
`failed_upload_<tag>` / `total_uplodad_failed` (sic) em UserDefaults.

### 8.5 Busca reversa
- **Google**: `googleSearch:` → `https://www.google.com/searchbyimage?image_url=%@/direct`
- **TinEye**: `tineyeSearch:` → `https://www.tineye.com/search?url=%@/direct`
  (implementado, sem botão nesta build — o botão `hor_search` chama Google).

O sufixo `/direct` aponta para a URL direta da imagem no prntscr.

### 8.6 Mecanismo "online action"
Ações que precisam da URL pública (search, share, edit, email) usam
`-[prntscrcom onlineAction:byFilename:]`: guardam o template de URL em
`needOnlineAction`, disparam o upload; em
`uploadingFinishedWithUrl:ThumbUrl:DeleteHash:Width:Height:` o app conta
quantos `%@` o template tem (`countString:@"%@" inText:` — 1 ou 2) e abre o
browser com a URL preenchida (`NSWorkspace openURL:`). Se não há ação
pendente, apenas exibe o painel com o link (§10).

## 9. API de upload (prntscr.com)

### 9.1 Endpoint e requisição (`-[PrntscrUploader upload:withDelegate:]`)

```
POST http://upload.prntscr.com/upload/%ld/%@/
Content-Type: multipart/form-data; boundary=0xKhTmLbOuNdArY
```

- `%ld` = timestamp (segundos), `%@` = hash md5 de `@"%@*%ld"`
  (filename*timestamp) via `md5HexDigest:`.
- Partes multipart:
  - `image` — PNG da captura (`Content-Disposition: form-data;
    name="image"; filename="<nome>"`), imagem completa;
  - `thumb` — thumbnail **JPEG** (`saveThumb:`, `createThumb:`),
    enviado apenas se `needsThumb`.
- Boundary fixo: `0xKhTmLbOuNdArY`.
- Cookies compartilhados (`sharedHTTPCookieStorage`, accept policy
  always) — usa sessão do prntscr se houver.
- Identificador do app: chave **`5CE3DF4D45AC`**, tag `Prntscr_5CE`
  (`getTag` — usado para contadores GA).

### 9.2 Resposta (`connectionDidFinishLoading:`)
XML parseado por `getTagText:forXML:` (`<%@>...</%@>`):
- `<url>` — URL da página da imagem (prnt.sc/xxxx);
- `<thumb>` — URL do thumbnail.

Em erro: notificação "Can't upload image please try again later."
(título "Lightshot") via `NSUserNotificationCenter` + contador de falhas.

### 9.3 Pós-upload (`-[prntscrcom uploadingFinishedWithUrl:ThumbUrl:DeleteHash:Width:Height:]`)
1. GA hit `success_upload_Prntscr_5CE`.
2. Registra a imagem na conta/galeria via API v1.1:
   `save:ThumbUrl:DeleteHash:AppId:Token:Width:Height:completion:`.
3. Se havia ação online pendente → abre browser; senão →
   `PanelBar` exibe o link com botões **Open** (abre no browser) e **Copy**
   (copia a URL para o clipboard como string), com fade-in/fade-out
   (`makeForDisplayUrl`, `fadeIn`/`fadeOut`, `setAlphaValue:`,
   animação com `beginGrouping`/`endGrouping`).

### 9.4 API v1.1 (JSON-RPC) — `PrntscrApi10Async`

Base: `https://api.prntscr.com/v1.1/` (JSON-RPC 2.0 via JSONAPI:
`{"jsonrpc":"2.0","method":…,"params":…,"id":…}`).

Métodos RPC usados:

| Método | Params | Uso |
|---|---|---|
| `save` | `img_url, thumb_url, delete_hash, app_id, app_token, width, height` | Registrar upload na galeria do usuário |
| `get_user` | `app_id`, `token` | Dados do usuário (`username`, `id`) |
| `attach_application` | `app_id`, `login_token`, `app_description`, `app_type` | Vincular o app à conta após login |
| `detach_application_ext` | `app_id`, `token` | Logout (`logoutUser`) |
| `get_login_url_and_token` | — | Iniciar login: retorna `loginUrl` + `loginToken` |

### 9.5 Fluxo de login (`-[prntscrcom loginUser:]`)
1. `get_login_url_and_token` → recebe `loginUrl` e `loginToken`.
2. Abre `loginUrl` no browser do usuário (formato alternativo no binário:
   `https://prntscr.com/app/attach_app.php?id=%@`).
3. Mostra `LoginPanel` (296×87, título "Lightshot Login", texto *"Please
   loggin on the prntscr.com page opened in your browser now."* — sic) com
   `NSProgressIndicator` indeterminado e faz polling de `get_user`.
4. Sucesso → `attach_application` (app_description = nome do host
   `currentHost.localizedName`, app_type) → guarda `token` e `username` em
   UserDefaults → notificação "You are logged in as %@." → menu vira
   "My gallery (<username>)".
5. Falha → notificação "Can't loggin. Please try again." (sic).
6. Logout → `detach_application_ext`, remove `token`, notificação
   "You logged out.".
7. Galeria: `getUserGalleryUrl` → `https://prntscr.com/gallery.html#id=%d`
   (id numérico do usuário).
8. `appid`: UUID gerado no primeiro launch (`CheckAppId` →
   `Common UUIDString`, chave UserDefaults `appid`) — identifica a
   instalação.

### 9.6 Uploaders Imgur (não expostos no UI desta build)
- `ImgurUploader`: `POST http://api.imgur.com/2/upload.json` multipart com
  campo `key` (API key) + `image` (PNG); resposta JSON parseada por
  key-paths `upload.links.original`, `upload.links.small_square`,
  `upload.image.deletehash`, `upload.image.width`. Tag `Imgur_%@`.
- `ImgurUploaderv3`: `POST https://imgur-apiv3.p.mashape.com/3/image.json`,
  headers `Authorization: Client-ID %@` e `X-Mashape-Authorization`, boundary
  longo fixo, campo `image` filename `.png` (octet-stream); key-paths
  `data.link`, `data.width`, `data.height`. Tag `ImgurMash_%@`.
- Não há seletor que os chame a partir do UI — são legado/alternativa de
  backend; a reimplementação pode ignorá-los.

## 10. Painéis e janelas (do MainMenu.nib)

| Painel | Classe | Tamanho | Conteúdo |
|---|---|---|---|
| About | `AboutPanel` | 445×187 | Ícone 128×128, "Lightshot" (fonte 40), "Version %@ (build %@)" (preenchido em runtime via `CFBundleShortVersionString`/`CFBundleVersion`), copyright, botões **Terms of Services** → `https://app.prntscr.com/privacy.html` e **Learn more** → `https://app.prntscr.com/learnmore.html` |
| Login | `LoginPanel` | 296×87 | Texto de instrução + progress bar indeterminada |
| Uploading | `PanelBar` | 354×36 | Durante upload: progress bar determinada (`setProgressValue:` via `connection:didSendBodyData:…`, ou `setProgressIndef:`); após: campo de texto com URL + botões **Open**/**Copy** |
| Preferences | NSPanel | 310×100 | Label "Capture screenshot:" + `MASShortcutView` (recorder de hotkey, ligado a `GlobalShortcut`) + checkbox **"Downscale Retina screens"** (switch, binding `values.downscaleRetinaScreens` no shared NSUserDefaultsController) |

Menu da barra de status (context menu): **Take screenshot**, **My gallery
(%username%)**, **Sign In...** / **Sign Out**, **Preferences...**,
**About Lightshot Screenshot...**, **Quit Lightshot Screenshot**. Versão
anônima vs. logada montadas por `MakeMenuForAnonUser` /
`MakeMenuForLoggedInUser:`. O hotkey registrado é exibido no caption do item
"Take screenshot" (`putHotkeyToMenuCaption`, key equivalent via
`keyCodeStringForKeyEquivalent`/`modifierFlagsString`).

O recorder de atalho (MASShortcutView) valida conflitos com atalhos do
sistema (`CopySymbolicHotKeys`, `kHISymbolicHotKeyCode/Modifiers`) e exibe
alerta "The key combination %@ cannot be used" / "This combination cannot be
used because it is already used by a system-wide keyboard shortcut…".

## 11. Preferências (NSUserDefaults)

| Chave | Tipo | Default | Significado |
|---|---|---|---|
| `GlobalShortcut` | NSData (MASShortcut arquivado: `KeyCode`+`ModifierFlags`) | **⌘⇧9** | Hotkey global de captura |
| `downscaleRetinaScreens` | BOOL | NO | Se YES, capturas Retina saem em 1× (cropToRect_hires_downscale); se NO, mantém 2× (cropToRect_hires) |
| `color` | NSData (NSColor arquivada) | vermelho | Cor atual das ferramentas |
| `appid` | string UUID | gerado no 1º launch | ID da instalação p/ API prntscr |
| `token` | string | — | Token de sessão prntscr (login) |
| `username` | string | — | Nome do usuário logado |
| `loginUrl` / `loginToken` | string | — | Estado do fluxo de login |
| `success_upload_%@`, `failed_upload_%@`, `total_uplodad_failed` | int | 0 | Contadores |
| `font_size` | float | 24.0 | Tamanho da fonte da ferramenta texto |
| `ShareToolbarVisible` | BOOL | — | Visibilidade da barra de share |

Mudanças em defaults disparam `defaultsChanged:` (observer de
`NSUserDefaultsDidChangeNotification`) que re-registra a hotkey.

## 12. Analytics (GoogleAnalytics)

Implementação própria do protocolo legado **UTM GIF**:
`https://www.google-analytics.com/__utm.gif?utmwv=4.4sh&utmp=%2F%@/%@&utmac=%@&utmcc=__utma%3D%@`
com conta **UA-31173726-1**. Mantém `ga.plsit` em
`~/Library/Application Support/Lightshot Screenshot/` (`ga_uid`,
`startDate`, `lastReport`, `reportCount`). Páginas/eventos disparados:
`SimpleUpload`, `SaveToDisk`, `Print`, `Copy`, `GoogleSearch`,
`TineyeSearch`, `ShareTwitter`, `ShareFacebook`, `ShareVK`,
`SharePinterest`, `SendEmail`, `Edit`, `loginUser`, `loginUserSuccess`,
`loginUserFailed`, `logoutUser`, `success_upload_<tag>`,
`failed_upload_<tag>`. Prefixo de plataforma `mac/lightshot`.

## 13. Formatos, qualidade e Retina

- Captura: `CGDisplayCreateImage` (RGB nativo do display).
- Saída local: **PNG** (`saveAsPngWithName:` via
  `representationUsingType:NSPNGFileType`); JPG só para thumbnails de upload
  (`saveAsJpgWithName:`). Nenhum controle de qualidade JPEG exposto ao usuário.
- Retina: se `downscaleRetinaScreens = NO` (default), o crop usa
  `cropToRect_hires:` → PNG em resolução física (2×). Se YES,
  `cropToRect_hires_downscale:` → PNG 1×. Telas não-Retina usam
  `cropToRect_lowres:`. Decisão via `backingScaleFactor`.
- Clipboard: dados TIFF/PNG no general pasteboard.

## 14. Comportamentos auxiliares observados

- `shakeWindow:`: sacudida animada da janela ao tentar iniciar captura com
  painel aberto (feedback de "já está em uso").
- O cursor é **escondido** durante o desenho (`NSCursor hide` no mouseDown
  com ferramenta ativa) e restaurado ao soltar/cancelar.
- `Common showNotificationTitle:informativeText:` — todas as mensagens de
  resultado (login, logout, falha de upload) usam `NSUserNotificationCenter`;
  `userNotificationCenter:didActivateNotification:` trata o clique.
- Arquivos temporários de upload: `getTempImageFilename:` (em diretório de
  suporte, removidos após uso).
- `InstallerHelper` (copiar para /Applications, login item) existe no binário
  mas **não é referenciado** — funcionalidade morta nesta versão.
- Header público remanescente em Resources: `NS(Attributed)String+Geometrics.h`
  — categoria de medição de texto usada pelo TextField (`sizeForWidth:
  height:font:` etc.).

## 15. Resumo das evidências principais

| Conclusão | Evidência |
|---|---|
| Hotkey default ⌘⇧9 | `applicationDidFinishLaunching:` → `shortcutWithKeyCode:0x19 modifierFlags:0x120000` |
| Dimming 50% | double `0.5`/`1.0` em `drawRect:` (fraction de `drawInRect:…fraction:`) |
| Sem lupa | nenhum símbolo de magnification; apenas badge `%dx%d` (Arial) |
| ⌘S/⌘D/⌘X/⌘C/⌘E/⌘P | jump table de `processKeyDown:` (0x10000d668) |
| Setas 1px/2px, Shift redimensiona | doubles `1.0`/`2.0` + `btl $0x11` em `moveSelection:withFlags:fast:` |
| Espessura 3–50 | floats `3.0`/`50.0` em `adjustCurrentWidth:` |
| Fonte texto Verdana 24, 10–250 | cfstring `Verdana`, double `24.0`, floats `10.0`/`250.0` em `adjustFontSize:` |
| Marker alpha 0.3 | double `0.30000001` em `drawMarker` |
| Arrow ±11,25° | doubles `π`, `±0.1963495` (π/16) em `drawArrow:` |
| Save só PNG | `setAllowedFileTypes:` com array count=1 `@"png"` em `saveLocal:` |
| Upload endpoint/boundary/campos | cfstrings `http://upload.prntscr.com/upload/%ld/%@/`, `0xKhTmLbOuNdArY`, `name="image"`, `name="thumb"` |
| App key prntscr | cfstring `5CE3DF4D45AC`, tag `Prntscr_5CE` |
| JSON-RPC v1.1 | cfstrings `https://api.prntscr.com/v1.1/`, métodos `save`/`get_user`/`attach_application`/`detach_application_ext` |
| Google reverse search | cfstring `https://www.google.com/searchbyimage?image_url=%@/direct` |
| Multi-monitor | loop `[NSScreen screens]` + `startForScreen:` por tela |
| Dead code InstallerHelper/Imgur/TinEye/email | classes e métodos presentes, zero referências no `__text` |

---

*Fim da especificação. Gaps residuais (não determináveis estaticamente com
certeza): posicionamento exato das barras em cada canto da seleção (a lógica
de `getMainToolbarPosition:andType:` depende de geometria em runtime),
composição visual exata do badge de tamanho, e se o thumbnail JPEG usa
qualidade específica (não há constante de compressão evidente — provável
default 1.0 de `representationUsingType:properties:`).*

import { i as __toESM, n as require_client, r as require_react, t as require_jsx_runtime } from "./jsx-runtime-BnQ64xvz.js";
//#region src/renderer/history/src/time.ts
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_client = /* @__PURE__ */ __toESM(require_client());
var MINUTE = 6e4;
var HOUR = 60 * MINUTE;
var DAY = 24 * HOUR;
var WEEK = 7 * DAY;
var MONTH = 30 * DAY;
var YEAR = 365 * DAY;
/** DateTools-style relative time ("Now", "5 minutes ago", …). */
function timeAgo(timestamp, now = Date.now()) {
	const diff = Math.max(0, now - timestamp);
	if (diff < 1e4) return "Now";
	if (diff < MINUTE) return `${Math.floor(diff / 1e3)} seconds ago`;
	if (diff < HOUR) {
		const n = Math.floor(diff / MINUTE);
		return n === 1 ? "1 minute ago" : `${n} minutes ago`;
	}
	if (diff < DAY) {
		const n = Math.floor(diff / HOUR);
		return n === 1 ? "1 hour ago" : `${n} hours ago`;
	}
	if (diff < WEEK) {
		const n = Math.floor(diff / DAY);
		return n === 1 ? "1 day ago" : `${n} days ago`;
	}
	if (diff < MONTH) {
		const n = Math.floor(diff / WEEK);
		return n === 1 ? "1 week ago" : `${n} weeks ago`;
	}
	if (diff < YEAR) {
		const n = Math.floor(diff / MONTH);
		return n === 1 ? "1 month ago" : `${n} months ago`;
	}
	const n = Math.floor(diff / YEAR);
	return n === 1 ? "1 year ago" : `${n} years ago`;
}
function dayLabel(timestamp, now = Date.now()) {
	const date = new Date(timestamp);
	const today = new Date(now);
	const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	const dayDiff = Math.round((startOfDay(today) - startOfDay(date)) / DAY);
	if (dayDiff === 0) return "Today";
	if (dayDiff === 1) return "Yesterday";
	return date.toLocaleDateString(void 0, {
		weekday: "short",
		month: "short",
		day: "numeric",
		year: "numeric"
	});
}
//#endregion
//#region src/renderer/history/src/ClippingCell.tsx
var import_jsx_runtime = require_jsx_runtime();
function fileNames(content) {
	return content.split("\n").map((line) => line.trim()).filter(Boolean).map((path) => path.split(/[\\/]/).pop() ?? path);
}
function Thumbnail({ clipping }) {
	const [dataUrl, setDataUrl] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		let cancelled = false;
		window.marpic.getClippingBlob(clipping.id).then((url) => {
			if (!cancelled) setDataUrl(url);
		}).catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [clipping.id, clipping.hash]);
	if (!dataUrl) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "cell-image-placeholder",
		children: clipping.contentPreview ?? "Image"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		className: "cell-image",
		src: dataUrl,
		alt: clipping.contentPreview ?? "Image",
		draggable: false
	});
}
function ClippingCell(props) {
	const { clipping, selected, revealSensitive, shortcutBadge } = props;
	const isColor = clipping.types.includes("color");
	const isImage = clipping.types.includes("image") || clipping.types.includes("screenshot");
	const isFile = clipping.types.includes("file");
	const isEmail = clipping.types.includes("email");
	const isUrl = clipping.types.includes("url");
	const obfuscated = clipping.sensitive && !revealSensitive;
	let body;
	if (obfuscated) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "cell-text cell-sensitive",
		children: "••••••••"
	});
	else if (isColor) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "cell-color",
		style: { background: clipping.content.trim() },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "cell-color-value",
			children: clipping.content.trim()
		})
	});
	else if (isImage) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Thumbnail, { clipping });
	else if (isFile) {
		const names = fileNames(clipping.content);
		body = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "cell-file",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "cell-file-icon",
				children: "📄"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "cell-file-name",
				children: [names[0], names.length > 1 ? ` +${names.length - 1} more` : ""]
			})]
		});
	} else if (isEmail) body = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "cell-text cell-email",
		children: ["✉ ", clipping.contentPreview ?? clipping.content]
	});
	else if (isUrl) body = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "cell-text cell-url",
		children: ["🔗 ", clipping.contentPreview ?? clipping.content]
	});
	else body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "cell-text",
		children: clipping.contentPreview ?? clipping.content
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `cell${selected ? " cell-selected" : ""}${isColor && !obfuscated ? " cell-color-wrap" : ""}`,
		onClick: props.onSelect,
		onDoubleClick: props.onActivate,
		onContextMenu: (event) => {
			event.preventDefault();
			props.onSelect();
			props.onContextMenu(event.clientX, event.clientY);
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "cell-body",
				children: body
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "cell-footer",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "cell-app",
						children: clipping.sourceApp ?? "Unknown"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "cell-time",
						children: timeAgo(clipping.createdAt)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						className: `cell-star${clipping.favorite ? " cell-star-on" : ""}`,
						title: clipping.favorite ? "Remove from favorites" : "Add to favorites",
						onClick: (event) => {
							event.stopPropagation();
							props.onToggleFavorite();
						},
						children: clipping.favorite ? "★" : "☆"
					})
				]
			}),
			shortcutBadge != null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "cell-badge",
				children: ["⌘", shortcutBadge]
			}),
			clipping.sensitive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "cell-lock",
				children: "🔒"
			})
		]
	});
}
//#endregion
//#region src/renderer/history/src/ContextMenu.tsx
function ContextMenu(props) {
	const { state, collections } = props;
	const ref = (0, import_react.useRef)(null);
	const [collectionsOpen, setCollectionsOpen] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const onDown = (event) => {
			if (ref.current && !ref.current.contains(event.target)) props.onClose();
		};
		const onKey = (event) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				props.onClose();
			}
		};
		window.addEventListener("mousedown", onDown, true);
		window.addEventListener("keydown", onKey, true);
		return () => {
			window.removeEventListener("mousedown", onDown, true);
			window.removeEventListener("keydown", onKey, true);
		};
	}, [props]);
	const item = (label, onClick, disabled = false) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		className: "menu-item",
		disabled,
		onClick: () => {
			props.onClose();
			onClick();
		},
		children: label
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref,
		className: "context-menu",
		style: {
			left: Math.min(state.x, window.innerWidth - 220),
			top: Math.min(state.y, window.innerHeight - 280)
		},
		children: [
			item("Copy", () => props.onCopy(false)),
			item("Copy as Plain Text", () => props.onCopy(true)),
			item("Paste", props.onPaste),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "menu-separator" }),
			item(state.clipping.favorite ? "Remove from Favorites" : "Add to Favorites", props.onToggleFavorite),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "menu-item menu-submenu-parent",
				onMouseEnter: () => setCollectionsOpen(true),
				onMouseLeave: () => setCollectionsOpen(false),
				children: [
					"Add to Collection ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "menu-arrow",
						children: "▸"
					}),
					collectionsOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "menu-submenu",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								className: "menu-item",
								onClick: () => {
									props.onClose();
									props.onAssign(null);
								},
								children: "None"
							}),
							collections.map((collection) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								className: `menu-item${state.clipping.collectionId === collection.id ? " menu-item-active" : ""}`,
								onClick: () => {
									props.onClose();
									props.onAssign(collection.id);
								},
								children: collection.name
							}, collection.id)),
							collections.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "menu-item menu-item-disabled",
								children: "No collections"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "menu-separator" }),
			item("Delete", props.onDelete)
		]
	});
}
//#endregion
//#region src/renderer/history/src/PreviewModal.tsx
function PreviewModal({ clipping, onClose }) {
	const [dataUrl, setDataUrl] = (0, import_react.useState)(null);
	const isImage = clipping.types.includes("image") || clipping.types.includes("screenshot");
	const isColor = clipping.types.includes("color");
	(0, import_react.useEffect)(() => {
		if (!isImage) return;
		let cancelled = false;
		window.marpic.getClippingBlob(clipping.id).then((url) => {
			if (!cancelled) setDataUrl(url);
		}).catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [clipping.id, isImage]);
	(0, import_react.useEffect)(() => {
		const onKey = (event) => {
			if (event.key === "Escape" || event.key === " ") {
				event.preventDefault();
				event.stopPropagation();
				onClose();
			}
		};
		window.addEventListener("keydown", onKey, true);
		return () => window.removeEventListener("keydown", onKey, true);
	}, [onClose]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "preview-overlay",
		onClick: onClose,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "preview-modal",
			onClick: (event) => event.stopPropagation(),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "preview-title",
				children: clipping.contentPreview ?? clipping.types.join(", ")
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "preview-body",
				children: isImage && dataUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					className: "preview-image",
					src: dataUrl,
					alt: "Preview"
				}) : isColor ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "preview-color",
					style: { background: clipping.content.trim() },
					children: clipping.content.trim()
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
					className: "preview-text",
					children: clipping.content
				})
			})]
		})
	});
}
//#endregion
//#region src/renderer/history/src/Sidebar.tsx
var TYPE_ICONS = {
	text: "T",
	url: "🔗",
	email: "✉",
	color: "●",
	image: "🖼",
	screenshot: "📸",
	file: "📄",
	sensitive: "🔒"
};
var TYPE_LABELS = {
	text: "Text",
	url: "URLs",
	email: "Emails",
	color: "Colors",
	image: "Images",
	screenshot: "Screenshots",
	file: "Files",
	sensitive: "Sensitive"
};
function isSame(a, b) {
	if (a.kind !== b.kind) return false;
	if (a.kind === "app" && b.kind === "app") return a.app === b.app;
	if (a.kind === "type" && b.kind === "type") return a.type === b.type;
	if (a.kind === "collection" && b.kind === "collection") return a.id === b.id;
	return true;
}
function Sidebar(props) {
	const { selection, apps, types, collections } = props;
	const [creating, setCreating] = (0, import_react.useState)(false);
	const [newName, setNewName] = (0, import_react.useState)("");
	const [renamingId, setRenamingId] = (0, import_react.useState)(null);
	const [renameValue, setRenameValue] = (0, import_react.useState)("");
	const entry = (key, label, target, extra) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		className: `sidebar-item${isSame(selection, target) ? " sidebar-item-active" : ""}`,
		onClick: () => props.onSelect(target),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "sidebar-item-label",
			children: label
		}), extra]
	}, key);
	const commitCreate = () => {
		if (newName.trim()) props.onCreateCollection(newName.trim());
		setNewName("");
		setCreating(false);
	};
	const commitRename = () => {
		if (renamingId != null && renameValue.trim()) props.onRenameCollection(renamingId, renameValue.trim());
		setRenamingId(null);
		setRenameValue("");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		className: "sidebar",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-title",
				children: "Marpic"
			}),
			entry("history", "🕘 History", { kind: "history" }),
			entry("favorites", "★ Favorites", { kind: "favorites" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-heading",
				children: "Apps"
			}),
			apps.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-empty",
				children: "None yet"
			}),
			apps.map((app) => entry(`app-${app.name}`, app.name, {
				kind: "app",
				app: app.name
			}, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sidebar-count",
				children: app.count
			}))),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-heading",
				children: "Types"
			}),
			types.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-empty",
				children: "None yet"
			}),
			types.map((facet) => entry(`type-${facet.type}`, `${TYPE_ICONS[facet.type] ?? "•"} ${TYPE_LABELS[facet.type] ?? facet.type}`, {
				kind: "type",
				type: facet.type
			}, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sidebar-count",
				children: facet.count
			}))),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "sidebar-heading",
				children: ["Collections", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					className: "sidebar-add",
					title: "New collection",
					onClick: () => setCreating(true),
					children: "+"
				})]
			}),
			collections.map((collection) => renamingId === collection.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				className: "sidebar-input",
				autoFocus: true,
				value: renameValue,
				onChange: (event) => setRenameValue(event.target.value),
				onBlur: commitRename,
				onKeyDown: (event) => {
					if (event.key === "Enter") commitRename();
					if (event.key === "Escape") setRenamingId(null);
				}
			}, `col-${collection.id}`) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "sidebar-collection",
				children: [
					entry(`collection-${collection.id}`, `🗂 ${collection.name}`, {
						kind: "collection",
						id: collection.id
					}, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "sidebar-count",
						children: collection.count
					})),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						className: "sidebar-mini",
						title: "Rename",
						onClick: () => {
							setRenamingId(collection.id);
							setRenameValue(collection.name);
						},
						children: "✎"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						className: "sidebar-mini",
						title: "Delete collection",
						onClick: () => props.onDeleteCollection(collection.id),
						children: "✕"
					})
				]
			}, `col-${collection.id}`)),
			creating && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				className: "sidebar-input",
				autoFocus: true,
				placeholder: "Collection name",
				value: newName,
				onChange: (event) => setNewName(event.target.value),
				onBlur: commitCreate,
				onKeyDown: (event) => {
					if (event.key === "Enter") commitCreate();
					if (event.key === "Escape") {
						setCreating(false);
						setNewName("");
					}
				}
			}),
			!creating && collections.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "sidebar-empty",
				children: "None yet"
			})
		]
	});
}
//#endregion
//#region src/renderer/history/src/App.tsx
function filterForSelection(selection) {
	switch (selection.kind) {
		case "favorites": return { favoritesOnly: true };
		case "app": return { sourceApp: selection.app };
		case "type": return { type: selection.type };
		case "collection": return { collectionId: selection.id };
		default: return {};
	}
}
function groupByDay(clippings) {
	const groups = [];
	let index = 0;
	for (const clipping of clippings) {
		const label = dayLabel(clipping.createdAt);
		const last = groups[groups.length - 1];
		if (last && last.label === label) last.items.push({
			clipping,
			index
		});
		else groups.push({
			label,
			items: [{
				clipping,
				index
			}]
		});
		index += 1;
	}
	return groups;
}
function App() {
	const [settings, setSettings] = (0, import_react.useState)(null);
	const [selection, setSelection] = (0, import_react.useState)({ kind: "history" });
	const [query, setQuery] = (0, import_react.useState)("");
	const [debouncedQuery, setDebouncedQuery] = (0, import_react.useState)("");
	const [clippings, setClippings] = (0, import_react.useState)([]);
	const [apps, setApps] = (0, import_react.useState)([]);
	const [types, setTypes] = (0, import_react.useState)([]);
	const [collections, setCollections] = (0, import_react.useState)([]);
	const [selectedIndex, setSelectedIndex] = (0, import_react.useState)(0);
	const [menu, setMenu] = (0, import_react.useState)(null);
	const [preview, setPreview] = (0, import_react.useState)(null);
	const [altHeld, setAltHeld] = (0, import_react.useState)(false);
	const [metaHeld, setMetaHeld] = (0, import_react.useState)(false);
	const searchRef = (0, import_react.useRef)(null);
	const stateRef = (0, import_react.useRef)({
		clippings,
		selectedIndex,
		settings,
		selection,
		menu,
		preview
	});
	stateRef.current = {
		clippings,
		selectedIndex,
		settings,
		selection,
		menu,
		preview
	};
	const loadFacets = (0, import_react.useCallback)(async () => {
		const [appList, typeList, collectionList] = await Promise.all([
			window.marpic.listApps(),
			window.marpic.listTypes(),
			window.marpic.listCollections()
		]);
		setApps(appList);
		setTypes(typeList);
		setCollections(collectionList);
	}, []);
	const loadClippings = (0, import_react.useCallback)(async () => {
		const q = debouncedQuery.trim();
		const list = q ? await window.marpic.searchClippings(q) : await window.marpic.listClippingsFiltered(filterForSelection(selection));
		setClippings(list);
		setSelectedIndex((current) => Math.min(current, Math.max(0, list.length - 1)));
	}, [debouncedQuery, selection]);
	(0, import_react.useEffect)(() => {
		window.marpic.getSettings().then(setSettings).catch(() => {});
		loadFacets();
		return window.marpic.onClippingsChanged(() => {
			loadClippings();
			loadFacets();
		});
	}, []);
	(0, import_react.useEffect)(() => {
		loadClippings();
	}, [loadClippings]);
	(0, import_react.useEffect)(() => {
		const timer = setTimeout(() => setDebouncedQuery(query), 200);
		return () => clearTimeout(timer);
	}, [query]);
	(0, import_react.useEffect)(() => {
		const onDown = (event) => {
			if (event.key === "Alt") setAltHeld(true);
			if (event.key === "Meta" || event.key === "Control") setMetaHeld(true);
		};
		const onUp = (event) => {
			if (event.key === "Alt") setAltHeld(false);
			if (event.key === "Meta" || event.key === "Control") setMetaHeld(false);
		};
		const onBlur = () => {
			setAltHeld(false);
			setMetaHeld(false);
		};
		window.addEventListener("keydown", onDown);
		window.addEventListener("keyup", onUp);
		window.addEventListener("blur", onBlur);
		return () => {
			window.removeEventListener("keydown", onDown);
			window.removeEventListener("keyup", onUp);
			window.removeEventListener("blur", onBlur);
		};
	}, []);
	const copyClipping = (0, import_react.useCallback)(async (clipping, asPlainText = false) => {
		await window.marpic.copyClipping(clipping.id, asPlainText);
	}, []);
	const runDefaultAction = (0, import_react.useCallback)(async (clipping) => {
		stateRef.current.settings?.defaultAction;
		await copyClipping(clipping);
		if (!stateRef.current.settings?.pinned) await window.marpic.hideHistory();
	}, [copyClipping]);
	(0, import_react.useEffect)(() => {
		const onKeyDown = (event) => {
			const state = stateRef.current;
			const meta = event.metaKey || event.ctrlKey;
			const inInput = event.target?.tagName === "INPUT";
			if (state.menu || state.preview) return;
			if (meta && event.key.toLowerCase() === "f") {
				event.preventDefault();
				searchRef.current?.focus();
				return;
			}
			if (meta && /^[1-9]$/.test(event.key)) {
				event.preventDefault();
				const target = state.clippings[Number(event.key) - 1];
				if (target) copyClipping(target);
				return;
			}
			if (inInput) {
				if (event.key === "Escape") {
					setQuery("");
					searchRef.current?.blur();
				}
				return;
			}
			const columns = Math.max(1, state.settings?.gridColumns ?? 3);
			const count = state.clippings.length;
			switch (event.key) {
				case "ArrowRight":
					event.preventDefault();
					setSelectedIndex((i) => Math.min(i + 1, count - 1));
					return;
				case "ArrowLeft":
					event.preventDefault();
					setSelectedIndex((i) => Math.max(i - 1, 0));
					return;
				case "ArrowDown":
					event.preventDefault();
					setSelectedIndex((i) => Math.min(i + columns, count - 1));
					return;
				case "ArrowUp":
					event.preventDefault();
					setSelectedIndex((i) => Math.max(i - columns, 0));
					return;
				case "Enter": {
					event.preventDefault();
					const target = state.clippings[state.selectedIndex];
					if (target) runDefaultAction(target);
					return;
				}
				case " ": {
					event.preventDefault();
					const target = state.clippings[state.selectedIndex];
					if (target) setPreview(target);
					return;
				}
				case "Escape":
					event.preventDefault();
					if (query) setQuery("");
					else window.marpic.hideHistory();
					return;
				case "Backspace":
					if (meta) {
						event.preventDefault();
						const target = state.clippings[state.selectedIndex];
						if (target) window.marpic.deleteClipping(target.id);
					}
					return;
			}
			if (meta && event.key.toLowerCase() === "l") {
				event.preventDefault();
				const target = state.clippings[state.selectedIndex];
				if (target) window.marpic.toggleFavorite(target.id);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [
		copyClipping,
		query,
		runDefaultAction
	]);
	const groups = (0, import_react.useMemo)(() => groupByDay(clippings), [clippings]);
	const columns = Math.max(1, settings?.gridColumns ?? 3);
	const togglePinned = () => {
		if (!settings) return;
		const next = !settings.pinned;
		setSettings({
			...settings,
			pinned: next
		});
		window.marpic.setSetting("pinned", next);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "app",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sidebar, {
				selection,
				apps,
				types,
				collections,
				onSelect: (next) => {
					setSelection(next);
					setQuery("");
					setSelectedIndex(0);
				},
				onCreateCollection: (name) => {
					window.marpic.createCollection(name).then(loadFacets);
				},
				onRenameCollection: (id, name) => {
					window.marpic.renameCollection(id, name).then(loadFacets);
				},
				onDeleteCollection: (id) => {
					window.marpic.deleteCollection(id).then(loadFacets);
					if (selection.kind === "collection" && selection.id === id) setSelection({ kind: "history" });
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
				className: "main",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "toolbar",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: searchRef,
						className: "search",
						type: "search",
						placeholder: "Search clippings…",
						value: query,
						onChange: (event) => setQuery(event.target.value)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						className: `pin-button${settings?.pinned ? " pin-button-on" : ""}`,
						title: settings?.pinned ? "Unpin window" : "Pin window (keep visible)",
						onClick: togglePinned,
						children: "📌"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid-scroll",
					children: clippings.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "empty-state",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "empty-title",
							children: "To get started just start copying things"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "empty-subtitle",
							children: "Everything you copy shows up here and is searchable. Press ⌘⌥V (Ctrl+Alt+V) anywhere to open Marpic."
						})]
					}) : groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "day-group",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "day-header",
							children: group.label
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid",
							style: { gridTemplateColumns: `repeat(${columns}, 1fr)` },
							children: group.items.map(({ clipping, index }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClippingCell, {
								clipping,
								selected: index === selectedIndex,
								revealSensitive: altHeld,
								shortcutBadge: metaHeld && index < 9 ? index + 1 : null,
								onSelect: () => setSelectedIndex(index),
								onActivate: () => void runDefaultAction(clipping),
								onToggleFavorite: () => void window.marpic.toggleFavorite(clipping.id),
								onContextMenu: (x, y) => setMenu({
									x,
									y,
									clipping
								})
							}, clipping.id))
						})]
					}, group.label))
				})]
			}),
			menu && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ContextMenu, {
				state: menu,
				collections,
				onClose: () => setMenu(null),
				onCopy: (asPlainText) => void copyClipping(menu.clipping, asPlainText),
				onPaste: () => void copyClipping(menu.clipping),
				onToggleFavorite: () => void window.marpic.toggleFavorite(menu.clipping.id),
				onAssign: (collectionId) => void window.marpic.assignToCollection(menu.clipping.id, collectionId),
				onDelete: () => void window.marpic.deleteClipping(menu.clipping.id)
			}),
			preview && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PreviewModal, {
				clipping: preview,
				onClose: () => setPreview(null)
			})
		]
	});
}
//#endregion
//#region src/renderer/history/src/main.tsx
import_client.createRoot(document.getElementById("root")).render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_react.StrictMode, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(App, {}) }));
//#endregion

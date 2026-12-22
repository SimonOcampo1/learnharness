import React, { act } from "react";
(globalThis as Record<string, unknown>).React = React;
import assert from "node:assert/strict";
import { it } from "node:test";
import { SidebarProvider, useSidebar } from "../components/sidebar";
import { mountPluginChrome } from "./helpers/plugin-chrome";

/** On a phone the sidebar used to open inline and crush the page to ~100px. */
async function mounted(phone: boolean, use: (state: () => { open: boolean; toggle: () => void }, storage: Map<string, string>) => Promise<void>) {
	const storage = new Map<string, string>();
	let current!: { open: boolean; toggle: () => void };
	const Probe = () => { current = useSidebar(); return null; };
	const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	const f = await mountPluginChrome({ activate() {} }, <SidebarProvider><Probe /></SidebarProvider>, { prepareDom(dom) {
		const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => { storage.set(key, value); } };
		Object.defineProperty(dom.window, "localStorage", { configurable: true, value: local });
		Object.defineProperty(globalThis, "localStorage", { configurable: true, value: local });
		Object.defineProperty(dom.window, "matchMedia", { configurable: true, value: () => ({ matches: phone, addEventListener() {}, removeEventListener() {} }) });
		return () => {
			Reflect.deleteProperty(dom.window, "localStorage"); Reflect.deleteProperty(dom.window, "matchMedia");
			if (previous) Object.defineProperty(globalThis, "localStorage", previous); else Reflect.deleteProperty(globalThis, "localStorage");
		};
	} });
	try { await use(() => current, storage); } finally { await f.close(); }
}

it("a phone starts with the drawer closed and never writes the desktop preference", () => mounted(true, async (state, storage) => {
	assert.equal(state().open, false);
	await act(async () => state().toggle());
	assert.equal(state().open, true);
	await act(async () => state().toggle());
	assert.equal(state().open, false);
	assert.equal(storage.has("lh:sidebar-open"), false);
}));

it("a wide browser still opens the sidebar by default and remembers the choice", () => mounted(false, async (state, storage) => {
	assert.equal(state().open, true);
	await act(async () => state().toggle());
	assert.equal(state().open, false);
	assert.equal(storage.get("lh:sidebar-open"), "0");
}));

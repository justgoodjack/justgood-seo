/*
 * WebMCP: registers Just Good tools for in-browser agents.
 * Tool definitions come from the server (window.JG_AGENT), so they always match the MCP server.
 * Does nothing in browsers without navigator.modelContext.
 */
(function () {
	'use strict';

	var cfg = window.JG_AGENT;
	var ctx = navigator.modelContext;
	if (!cfg || !cfg.endpoint || !ctx || typeof ctx.registerTool !== 'function') return;

	function rpc(name, args) {
		return fetch(cfg.endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name: name, arguments: args || {} } })
		})
			.then(function (r) { return r.json(); })
			.then(function (j) {
				if (j.error) throw new Error(j.error.message);
				return j.result;
			});
	}

	function register(def) {
		try {
			ctx.registerTool(def);
		} catch (e) {
			/* A tool with this name may already be registered; ignore. */
		}
	}

	(cfg.tools || []).forEach(function (t) {
		register({
			name: t.name,
			description: t.description,
			inputSchema: t.inputSchema,
			annotations: t.annotations,
			execute: function (input) { return rpc(t.name, input); }
		});
	});

	register({
		name: 'read_this_page',
		description: 'Read the page the visitor is currently on as clean Markdown.',
		inputSchema: { type: 'object', properties: {}, additionalProperties: false },
		annotations: { readOnlyHint: true },
		execute: function () {
			return fetch(window.location.href, { headers: { 'Accept': 'text/markdown' } })
				.then(function (r) { return r.text(); })
				.then(function (text) { return { content: [{ type: 'text', text: text }] }; });
		}
	});
})();

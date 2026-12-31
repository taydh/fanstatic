/**
 * author: Taufan
 * email: contact@annexdesk.com
 * license: Apache-2.0
 * 
 * purpose: Collection of methods to fill the role of HTML templating.
 * description: fanstatic.js core library, solve issues related to dynamic assets loading and run:
 * - Custom Trail to workaround on browser cache
 * - Inserter to insert external assets
 * - Fetches to load external data
 * - Async Counter to manage asynchronous prosess
 */
{
	const _resolveSpan = function(span) {
		let p = span.slice(-1)
		let n = span.slice(0, -1)
		let secMap = {d:86400, h:3600, m:60, s:1}
		
		return secMap[p] * n * 1000
	}

	const _resolveCustomTrail = function(opt, settings) {
		if (opt.hasOwnProperty('trail_key') && !opt.trail_key) return { key: null, value: null };
		else if (!opt.hasOwnProperty('trail_key')) return false;

		let tail_key = opt.hasOwnProperty('trail_key') ? opt.trail_key : settings.trail_key
		let tail_span = opt.hasOwnProperty('trail_span') ? opt.trail_span : settings.trail_span
		let vs = vn = Date.now()
		let diff = _resolveSpan(tail_span)

		vs = (vn - diff) < vs ? vs: vn

		return {key: tail_key, value: String(vs)}
	};
	
	const _fanstatic = {
		settings: {
			current_script: document.currentScript,
			base_url: document.currentScript.dataset.baseUrl ? this.withoutTrailingSlash(document.currentScript.dataset.baseUrl) : 'https://fanstatic.annexdesk.com',
			version: 'v2',
			trail_key: '_',
			trail_span: '1d', //dhms
		},

		assign: function(opt) {
			Object.assign(this.settings, opt)
		},

		/* headjack scripts */
		
		insertScripts: function (urls, defaultProperties = { defer: 1 }) {
			var nonEmptyUrls = [];
			for (let url of urls) if (!!url) nonEmptyUrls.push(url);
			urls = nonEmptyUrls;

			return new Promise((resolve) => {
				var el
				var asyncCounter = this.asyncCounter(urls.length, () => resolve(true))

				if (urls.length == 0) resolve(true);
				else {
					for (let url of urls) {
						el = document.createElement('script')
						el.onload = (() => asyncCounter.done());
						el.onerror = (() => asyncCounter.done());

						for (let entry of Object.entries(defaultProperties)) {
							el[entry[0]] = entry[1]
						}

						if (typeof url === 'object') {
							el.src = url.src

							for (let entry of Object.entries(url.attributes || {})) {
								el.setAttribute(entry[0], entry[1])
							}
						}
						else {
							el.src = url;
						}

						document.head.appendChild(el);
					}
				}
			});
		},

		insertStyles: function (urls) {
			var nonEmptyUrls = [];
			for (let url of urls) if (!!url) nonEmptyUrls.push(url);
			urls = nonEmptyUrls;

			return new Promise((resolve) => {
				var el;
				var asyncCounter = this.asyncCounter(urls.length, () => resolve(true))

				if (urls.length == 0) resolve(true);
				else {
					for (let url of urls) {
						el = document.createElement('link')
						el.onload = (() => asyncCounter.done());
						el.onerror = (() => asyncCounter.done());

						el.setAttribute('rel','stylesheet')
						el.href = url

						document.head.appendChild(el)
					}
				}
			})
		},

		insertLess: function (urls) {
			var nonEmptyUrls = [];
			for (let url of urls) if (!!url) nonEmptyUrls.push(url);
			urls = nonEmptyUrls;
			
			return new Promise((resolve) => {
				var el;
				var asyncCounter = this.asyncCounter(urls.length, () => resolve(true))

				if (urls.length == 0) resolve(true);
				else {
					for (let url of urls) {
						el = document.createElement('link')
						el.onload = (() => asyncCounter.done());
						el.onerror = (() => asyncCounter.done());
						
						asyncCounter.done(); // no onload triggered

						el.setAttribute('rel','stylesheet/less');
						el.setAttribute('type','text/css');
						el.href = url

						document.head.appendChild(el)
					}
				}
			})	
		},

		insertPreloads: function (items) {
			var nonEmptyItems = [];
			for (let item of items) if (!!item) nonEmptyItems.push(item);
			items = nonEmptyItems;

			var el;

			for (let item of items) {
				el = document.createElement('link')
				el.setAttribute('rel','preload')
				el.href = item.url
				el.as = item.as

				document.head.appendChild(el)
			}
		},

		insertPreloadedScripts: function(items) {
			const items_ = [];

			for (let item of items) {
				if (!document.querySelector('head > link[rel="preload"][href="' + item.url + '"]')) {
					items_.push(item);
				}
			}

			return this.insertScripts(items_, defaultProperties);
		},

		includeScripts: function(urls, defaultProperties = { defer: 1 }) {
			const urls_ = [];

			for (let url of urls) {
				if (!document.querySelector('head > style[src="' + ('object' == typeof url ? url.src : url) + '"]')) {
					urls_.push(url);
				}
			}

			return this.insertScripts(urls_, defaultProperties);
		},

		includeStyles: function(urls, defaultProperties = { defer: 1 }) {
			const urls_ = [];

			for (let url of urls) {
				if (!document.querySelector('head > script[href="' + url + '"]')) {
					urls_.push(url);
				}
			}

			return this.insertStyles(urls_);
		},

		/* Async Counter */

		asyncCounter : function(count, onComplete) {
			return {
				counter: count,
				done: function() {
					if (0 == --this.counter) onComplete();
				}
			}
		},

		

		/* trail */

		tail: function(asObject = false) { return this.trail(asObject); },
		trail: function(asObjet = false) {
			if (this.settings.tail_key) this.settings.trail_key = this.settings.tail_key;
			if (this.settings.tail_span) this.settings.trail_span = this.settings.tail_span;
			if (!this.settings.trail_key || !this.settings.trail_span) return { key:null, value:null};

			let vn = vs = Date.now()
			let diff = _resolveSpan(this.settings.trail_span)

			if (localStorage.hasOwnProperty('fanstatic.trail_value')) {
				vs = localStorage.getItem('fanstatic.trail_value')
				vs = (vn - diff) < vs ? vs: vn
			}

			if (vs == vn) {
				localStorage.setItem('fanstatic.trail_value', vs)
			}

			let trail = {key: this.settings.trail_key, value: String(vs)}

			return asObjet
				? trail
				: `${trail.key}=${trail.value}`
		},
		
		/* Data Fetchers */

		fetchUrls: async function(urls, opt) {
			let result = []

			for (let url of urls) {
				let urlOpt

				if (typeof url == 'object') {
					urlOpt = url
					url = urlOpt.url
				}

				/* simple filename is an invalid url, assign base URI instead */
				if (!url.startsWith('http') && url[0] != '/') {
					url = document.baseURI + url
				}

				/* resolve trail */
				let trail = _resolveCustomTrail(opt || {}, this.settings) || this.trail(true)
				if (url[0] == '/') url = window.location.origin + url;
				url = new URL(url)
				if (trail.key) url.searchParams.append(...Object.values(trail))

				/* fetch external template */
				const response = await fetch(url);

				if (!response.ok) {
					throw new Error(`[External text not found]`, url);
				}
			
				try {
					let type = urlOpt?.type || opt?.type || 'text'

					result.push(await ((type == 'json')
						? response.json() 
						: response.text()));
				}
				catch(err) {
					console.error('[File fetch error]', url.href, err)
					result.push(null)
				}
			}

			return result;
		},

		fetchText: async function(urlRel, opt = {}) {
			let isArray = Array.isArray(urlRel)
			let result = await this.fetchUrls(isArray ? urlRel : [urlRel], Object.assign(opt, { type: 'text' }))
			return isArray ? result : result[0];
		},

		fetchJson: async function(urlRel, opt = {}) {
			let isArray = Array.isArray(urlRel)
			let result = await this.fetchUrls(isArray ? urlRel : [urlRel], Object.assign(opt, { type: 'json' }))
			return isArray ? result : result[0];
		},

		fetchYaml: async function(urlRel, opt = {}) {
			let isArray = Array.isArray(urlRel)
			let result;

			try {
				result = await this.fetchUrls(isArray ? urlRel : [urlRel], Object.assign(opt, { type: 'text' }))
			} catch(err) {
				console.error(err);
			}

			if (result) {
				result = result.map(text => jsyaml.load(text));
					
				return isArray ? result : result[0];
			}
			else {
				return null;
			}
		},

		/* URL Helper */

		withoutTrailingSlash : function (str) {
			return str.replace(/\/+$/, '');
		},

		withTrailingSlash : function (str) {
			return '/' == str[str.length - 1] ? str : str + '/';
		},
		
		getVersionedBaseUrl: function(version =  this.settings.version) {
			return this.settings.base_url + '/' + version;
		},

		getLandingPath: function(siteBaseUrl, appendSlash = false) {
			let path = (window.location.origin + window.location.pathname)
				.slice(fanstatic.withoutTrailingSlash(siteBaseUrl).length);

			return appendSlash ? ('/' == path[path.length - 1] ? path : path + '/') : path;
		},
		
		getLandingPathEntries: function(siteBaseUrl) {
			return this.getLandingPath(siteBaseUrl, true).split('/').slice(0,-1)
		},

		getLandingPage: function(siteBaseUrl, routeEntries, appendSlash = false) {
			let lps = this.getLandingPathEntries(siteBaseUrl, appendSlash);
			let lp = lps[lps.length - 1];
			let entry = Object.entries(routeEntries).find(a => a[1].includes(lp))

			return entry ? entry[0] : null;
		},

		/* Prepared Command */

		command: {
			_attributes: {
				'data-fanstatic': async function(target, query) {
					await fanstatic.command.runCommand(query, target, null);
				},
			},
			_commands: {},

			registerCommand: function(command, fn) {
				if (this._commands.hasOwnProperty(command)) {
					throw '❌ Fanstatic.command: Fail registering command, command already exists';
				}

				this._commands[command] = fn
			},

			registerAttribute: function(attribute, fn) {
				if (this._attributes.hasOwnProperty(attribute)) {
					throw '❌ fanstatic.command: Fail registering attribute, attribute already exists';
				}

				this._attributes[attribute] = fn
			},

			processAttributes: async function(roof, suffix='') {
				let count = 0;
				let targets;

				/* with command attributes */
				for (let cmdAttr of Object.entries(this._attributes)) {
					const attr = cmdAttr[0] + suffix;
					targets = roof.querySelectorAll(`[${attr}]`);

					if (targets) {
						count += targets.length;

						for (let target of targets) {
							const query = target.getAttribute(attr)
							const fn = cmdAttr[1]

							target.removeAttribute(cmdAttr[0])
							
							await fn(target, query)
						}
					}
				}

				if (_fanstatic.settings.log_render) console.log('fanstatic.command.processAttributes count:', count)
			},

			runCommand: async function(command, target, args) {
				if (_fanstatic.settings.log_render) console.log('🤖 command:', command, target)

				let fn = this._commands[command]
				
				if (fn) return fn(target, args)
			},
		},
	}

	var fanstatic = _fanstatic;
	window.dispatchEvent(new CustomEvent('fanstatic.load'), { detail: fanstatic })
	console.log('⭐ fanstatic usage visit https://fanstatic.annexdesk.com/docs/?doc=script-help')
}
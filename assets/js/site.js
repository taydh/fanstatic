{
	let _url = null;
	let _baseUrl = {
		site: null,
		environment: null,
		group: null,
		get design() { return this.site + '/design'; } ,
		get variant() { return this.group + `/@${_params.variant}!${_params.framework}`; } ,
		get framework() { return this.design + `/!${_params.framework}`; },
	};
	let _env = {};
	let _params = {
		group: null,
		design: null,
		variant: null,
		framework: null,
	};
	let _variantModule = null;
	let _designMap = null;

	const _resolveEnvironmentVariables = async function(alternateEnvironmentBaseUrls){
		let environmentBaseUrl = null;

		alternateEnvironmentBaseUrls.forEach(path => {
			if (window.location.href.startsWith(path)) environmentBaseUrl = path;
		});
		
		_baseUrl.environment = environmentBaseUrl;

		return await fanstatic.fetchJson(environmentBaseUrl + '/env.' + window.location.host.replace(/[:/]/g, "_") + '.json');
	}

	const _init = async function(opt){
		/* import variant module */
		await (await site.variantModule).init(opt);

		if (window.location.hash) {
			fanstatic.scrollTo(window.location.hash);
		}
	}

	/* site will resolve to window level variable when declared with var */
	var site = {
		get url() {
			if (!_url) _url = new URL(window.location);

			return _url;
		},
		get usp() { return this.url.searchParams; },
		get env() { return _env },
		get baseUrl() { return _baseUrl; },
		get params() { return _params; },
		get variantModule() {
			return (async () => {
				if (!_variantModule) _variantModule = await import(_baseUrl.variant + `/variant.mjs?` + fanstatic.trail());

				return _variantModule;
			})();
		},
		get designMap() {
			return (async () => {
				if (!_designMap) _designMap = await fanstatic.fetchYaml(`${site.env.design_base_url}/(assets)/design-map.yaml?` + fanstatic.trail());

				return _designMap;
			})();
		},
		start(opt) {
			_params.group = opt.group || null;
			_params.design = opt.design || null;
			_params.variant = opt.variant;
			_params.framework = opt.framework;

			return new Promise((resolve) => {
				document.addEventListener('DOMContentLoaded', async function () {
					/* assign baseUrls */
					_baseUrl.site = fanstatic.withoutTrailingSlash(document.baseURI);
					_baseUrl.group = _baseUrl.site;

					/* populate site environment variables */
					const env = await _resolveEnvironmentVariables(opt.alternateEnvironmentBaseUrls);
					
					Object.assign(_env, env);

					/* populate fanstatic settings from environment variables */
					fanstatic.assign(_env.fanstatic);

					/*
					* this page is part of fanstatic development, hence fanstatic loaded dynamically and the slowest way
					* for usual use where fanstatic loaded normally in <head>, see https://fanstatic.annexdesk.com/docs
					* */

					const asyncCounter = fanstatic.asyncCounter(5, async () => {
						await _init();

						resolve();
					});

					window.addEventListener('fanstatic.visual.load', () => asyncCounter.done());
					window.addEventListener('fanstatic.template.load', () => asyncCounter.done());
					window.addEventListener('fanstatic.design.load', () => asyncCounter.done());
					window.addEventListener('fanstatic.tools.load', () => asyncCounter.done());

					fanstatic.insertScripts([
						fanstatic.getVersionedBaseUrl() + '/ext.visual.js?' + fanstatic.trail(),
						fanstatic.getVersionedBaseUrl() + '/ext.tools.js?' + fanstatic.trail(),
						fanstatic.getVersionedBaseUrl() + '/ext.design.js?'  + fanstatic.trail(),
						fanstatic.getVersionedBaseUrl() + '/ext.template.js?' + fanstatic.trail(),
					]).then(() => asyncCounter.done());	
				});
			})
		},
		finish() {
			_designMap = null;
		},
		getDesignParts(idString) {
			const parts = idString.split(/[.@]+/);

			return {
				group: parts[0],
				design: parts[1],
				variant: parts[2],
			};
		},
	}
}
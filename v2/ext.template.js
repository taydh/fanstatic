{
	const _parseData = function(text, type) {
		switch (type) {
		case 'text/yaml': return jsyaml.load(text); break;
		case 'text/json': return JSON.parse(text); break;
		}
		
		return null;
	};

	const _fanstatic = fanstatic;

	_fanstatic.assign({
		local_area_id: 'fanstatic-area',
		log_render: false,
	})

	Object.entries({
		'fanstatic.appendTemplate': async function(target, args) {
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))

			var dataElement = target.querySelector('script[type="text/json"]') || target.querySelector('script[type="text/yaml"]');
			var data = dataElement ? _parseData(dataElement.innerHTML, dataElement.getAttribute('type')) : null

			var templateOptions = Object.assign({
				renderer: target.dataset.templateRenderer || null,
				data: data,
			}, args?.templateOptions || {});
			
			return _fanstatic.appendTemplate(target, template, templateOptions);
		},
		'fanstatic.replaceTemplate': async function(target, args) {
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))

			var dataElement = target.querySelector('script[type="text/json"]') || target.querySelector('script[type="text/yaml"]');
			var data = dataElement ? _parseData(dataElement.innerHTML, dataElement.getAttribute('type')) : null

			var templateOptions = Object.assign({
				renderer: target.dataset.templateRenderer || null,
				data: data,
			}, args?.templateOptions || {});

			return _fanstatic.replaceTemplate(target, template, templateOptions);
		},
		'fanstatic.replaceModel': async function(target, args) {
			var dataElement = target.querySelector('script[type="text/json"]') || target.querySelector('script[type="text/yaml"]');
			var data = args?.data || _parseData(dataElement.innerHTML, dataElement.getAttribute('type'))
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))

			return _fanstatic.replaceTemplate(target, template, { model: data, data: data });
		},
		'fanstatic.appendModel': async function(target, args) {
			var dataElement = target.querySelector('script[type="text/json"]') || target.querySelector('script[type="text/yaml"]');
			var data = args?.data || _parseData(dataElement.innerHTML, dataElement.getAttribute('type'))
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))

			return _fanstatic.appendTemplate(target, template, { model: data, data: data});
		},
		'fanstatic.replaceYaml': async function(target, args) {
			var data = jsyaml.load(target.querySelector('script[type="text/yaml"]').innerHTML)
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))
			return _fanstatic.replaceTemplate(target, template, { model: data, data: data });
		},
		'fanstatic.appendYaml': async function(target, args) {
			var data = jsyaml.load(target.querySelector('script[type="text/yaml"]').innerHTML)
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))
			return _fanstatic.replaceTemplate(target, template, { model: data, data: data });
		},
		'fanstatic.appendMarkdown': async function(target, args) {
			var template = args?.template
				|| (target.dataset.templateUrl ? target.dataset.templateUrl : target.querySelector('template'))
			return _fanstatic.appendTemplate(target, template, { renderer: 'markdown' });
		},
	}).forEach(([command, fn]) => {
		_fanstatic.command.registerCommand(command, fn);
	});

	Object.entries({
		'data-template': async function(target, query) {
			let command = query;
			return fanstatic.command.runCommand(command, target)
		},
		'data-template-append': async function(target, query) {
			return fanstatic.command.runCommand('fanstatic.appendTemplate', target, {
				template: query, // default selector sudah tercover di command // || target.querySelector('template')
				templateOptions: fanstatic.elementStorage.get(target, 'templateOptions') || null,
			})
		},
		'data-template-replace': async function(target, query) {
			return fanstatic.command.runCommand('fanstatic.replaceTemplate', target, {
				template: query, // default selector sudah tercover di command //|| target.querySelector('template')
				templateOptions: fanstatic.elementStorage.get(target, 'templateOptions') || null,
			})
		},
		'data-template-append-model': async function(target, query) {
			return fanstatic.command.runCommand('fanstatic.appendModel', target, {
				template: query, // default selector sudah tercover di command // || target.querySelector('template'),
				data: fanstatic.elementStorage.get(target, 'templateOptions').model || null,
			})
		},
		'data-template-replace-model': async function(target, query) {
			return fanstatic.command.runCommand('fanstatic.replaceModel', target, {
				template: query, // default selector sudah tercover di command // || target.querySelector('template'),
				data:  fanstatic.elementStorage.get(target, 'templateOptions').model || null,
			})
		},
		'data-template-append-markdown': async function(target, query) {
			return fanstatic.command.runCommand('fanstatic.appendMarkdown', target, {
				template: query // default selector sudah tercover di command // || target.querySelector('template')
			})
		},
	}).forEach(([attribute, fn]) => {
		_fanstatic.command.registerAttribute(attribute, fn);
	});

	Object.assign(_fanstatic, {
		TEMPLATE_OPTION_MODE: {
			FULL: 0,
			MODEL: 1,
			DATA: 2,
		},

		ELEMENT_STORAGE_KEYS: {
			PART_CONTROLLER: 'fanstatic.part_controller',
		},
		
		_getTemplateElement: function(url) {
			return document.getElementById(this.settings.local_area_id)?.querySelector(`template[data-url="${url}"]`)
		},

		_templateCustomerMap: new Map(),

		_loadTemplate: async function(urlRel, opt){
			let hasError = false
			let tpl = this._getTemplateElement(urlRel)
			
			if (!tpl) {
				const templateCustomerMap = _fanstatic._templateCustomerMap;

				return new Promise(async(resolve, reject) => {
					window.addEventListener('fanstatic.template_loaded:' + urlRel, () => {
						if (!tpl) {
							tpl = this._getTemplateElement(urlRel);
							templateCustomerMap.get(urlRel).count--;
						}
						
						resolve(tpl);
					});

					if (!templateCustomerMap.has(urlRel) || 0 == templateCustomerMap.get(urlRel).count) {
						templateCustomerMap.set(urlRel, { count: 1 });

						try {
							/* fetch external template */
							const text = await this.fetchText(urlRel, opt);
							this.registerTemplateFromText(urlRel, text);
							window.dispatchEvent(new CustomEvent('fanstatic.template_loaded:' + urlRel));
						} catch (error) {
							hasError = error
							
							if (error._part) throw error
							else console.error('[fanstatic template load error]', error.message, urlRel);

							reject(error);
						}
					}
					else {
						templateCustomerMap.get(urlRel).count++;
					}
				});
			}
			else {
				return tpl;	
			}
		},

		_resolvePartial: function(tplOrUrl, isMustache = false) {
			let tpl = typeof(tplOrUrl) == 'string' ? this._getTemplateElement(url) : tplOrUrl

			if (!tpl) return false

			let url = tpl.getAttribute('data-url')
			let tmp = tpl.content.cloneNode(true)
			let src = Array.from(tmp.children).find(n => n.tagName === 'SCRIPT' && ['', 'javascript'].includes(n.getAttribute('type') || ''))
			let nodes = []

			if (src) tmp.removeChild(src)
		
			for (let c of tmp.childNodes) {
				if (c.tagName) nodes.push(c)
			}

			return { url:url, template:tpl, clonedContent:tmp, childrenNodes:nodes, scriptElement:src }
		},

		_resolveScriptOptions: function(scriptElement, url) {
			var partScriptError = false
			var sourceUrl = url ? url : 'template-' + Date.now()
			var scriptOpt = {
				renderer: null,
				classfix: null,
				model: null,
				onload: null,
				oninsert: null,
				onplace: null,
				controller: null,
			}

			try {
				let testOpt = (new Function(`\n\n//# sourceURL=${sourceUrl}\n\n` + scriptElement.innerHTML))();

				if (testOpt) {
					partScriptError = true

					if (typeof testOpt === 'object') {
						Object.assign(scriptOpt, testOpt)
					} else if (typeof testOpt === 'function') {
						scriptOpt.onload = testOpt
					}
				}

				return scriptOpt
			}
			catch (error) {
				error._script_url = url

				throw error 
			}
		},

		_onplaceQueue: [],
		
		_insertTemplate: async function(target, url, opt = {}, optMode, insertFn) {
			if (optMode == 1) opt = { model: opt };
			else if (optMode == 2) opt = { data: opt };

			if (['after','before'].includes(insertFn) && target == document.body) {
				console.error('[cannot target document.body with insertAfter method]');
				return;
			}

			if (this.settings.log_render) console.log('🧩 resolving:', url)

			try {
				var tpl = (url && typeof(url) === 'object' && url.tagName === 'TEMPLATE')
					? url
					: await this._loadTemplate(url, opt)
			} catch (error) {
				// already emit console error on _loadTemplate
				return false;
			}

			var part = this._resolvePartial(tpl)
			var scriptOpt = {}

			if (!part) return false;

			try {
				if (part.scriptElement) {
					scriptOpt = this._resolveScriptOptions(part.scriptElement, part.url)
				}

				if (opt.renderer && !scriptOpt.renderer) scriptOpt.renderer = opt.renderer
				if (opt.classfix) scriptOpt.classfix = Object.assign(scriptOpt.classfix || {}, opt.classfix)
				if (opt.model) scriptOpt.model = Object.assign(scriptOpt.model || {}, opt.model)

				return await this._processPartial(target, url, opt, insertFn, part, scriptOpt)
			}
			catch (error) {
				console.error('[error processing template]', url, error)
				return false;
			}
		},

		_processPartial: async function(target, url, opt, insertFn, part, scriptOpt) {
			let tmp = document.createElement('div');
			tmp.append(part.clonedContent);
			let text = tmp.innerHTML;

			// 1st step A: template text mutation

			if (scriptOpt.mutate) {
				text = scriptOpt.mutate(text);
			}

			// 1st step B: render text with model

			let model = scriptOpt.model || {};
			let renderers = scriptOpt.renderer || false ? scriptOpt.renderer.split(' ') : [];

			for (let r of renderers) {
				switch (r) {
				case 'mustache':
					text = Mustache.render(text, model, model._partialTemplates_ || {});
					break;
				case 'markdown':
					text = marked.parse(text);
					break;
				case 'yhtm':
					text = this.renderYhtm(text);
					break;
				}
			}

			tmp.innerHTML = text;

			/* 2nd step: onload, postload, run command, apply classfix */

			let nodes = [];
			tmp.childNodes.forEach(n => nodes.push(n));
			
			let roof = tmp

			if (scriptOpt.onload) {
				await scriptOpt.onload(roof, opt.data, part.url);
			}

			if (opt.postload) {
				await opt.postload(roof, scriptOpt.controller);
			}

			/* run commands */
			await this.command.processAttributes(roof);

			/* apply template classfix, on load not affected by FOUC */
			if (scriptOpt.classfix) this.applyClassfix(roof, scriptOpt.classfix, url);

			/* 3rd step: oninsert and postinsert */
			let targetParentElement = null;

			if (insertFn === 'replaceElement') {
				target['after'](...tmp.childNodes);
				targetParentElement = target.parentElement;
				target.remove();
			}
			else {
				target[insertFn](...tmp.childNodes)
			}

			if (this.settings.log_render) console.log('🧵 inserted:', part.url)
			
			/* roof changed after insert */

			roof = ['after','before','replaceElement'].includes(insertFn) ? (targetParentElement || target.parentElement) : target

			if (scriptOpt.oninsert) {
				await scriptOpt.oninsert(nodes, opt.data, part.url);
			}
			
			if (opt.postinsert) {
				await opt.postinsert(nodes, scriptOpt.controller);
			}

			/* 4th step: collect onplace and put in queue, and process nested onqueue if this the top template */

			if (typeof(scriptOpt.onplace) == 'function') {
				let fn = async function() {
					await scriptOpt.onplace(nodes, opt.data, part.url);
				}

				this._onplaceQueue.push( fn );

				if (opt.postplace) {
					let fn = async function() {
						await opt.postplace(nodes, opt.data, part.url);
					}
					this._onplaceQueue.push( fn );
				}
			}

			/* run onplace queue if roof in on visible DOM */

			if (document.body.contains(roof)) {
				/* run commands */
				// await this.searchOnPlaceAndRun(roof)
				this.command.processAttributes(roof, '-onplace');

				if (this.settings.log_render) console.log('🎬 placed:', part.url)

				/* apply global classfix before onplace method called */
				/* update 2026-12-02 Global classfixes removed in favor of local classfix */
				// this.applyClassfixes(roof, url);

				/* execute onplace queue, this allow override global classfix when necessary */
				if (this._onplaceQueue.length > 0) {
					let fn;
					while(this._onplaceQueue.length > 0) {
						fn = this._onplaceQueue.shift();
						await fn();
					}
				}
			}

			return Object.assign(scriptOpt.controller || {}, 
				{ 
					_template: {
						target: target,
						url: url,
						opt: opt,
						insertFn: insertFn,
						part: part,
						scriptOpt: scriptOpt,
					}
				}
			);
		},

		/* commands */

		// searchOnLoadAndRun: async function(roof) {
		// 	return this.command.processAttributes(roof);
		// },

		// searchOnPlaceAndRun: async function(roof) {
		// 	return this.command.processAttributes(roof, '-onplace');

			// let count = 0;
			// let targets;
			// let targets = roof.querySelectorAll('[data-command-onrender]')
			
			// for (let target of targets) {
			// 	let cmd = target.dataset.fanstaticCommandOnrender
			// 	target.removeAttribute('data-command-onrender')
			// 	this.run(target, cmd)
			// }

			/* with command attributes */
			// for (let cmdSel of Object.entries(this._commandAttributes)) {
			// 	const attr = cmdSel[0] + '-onplace'
			// 	targets = roof.querySelectorAll(`[${attr}]`)
				
			// 	if (targets) {
			// 		count += targets.length

			// 		for (let target of targets) {
			// 			const query = target.getAttribute(attr)
			// 			const fn = cmdSel[1]

			// 			target.removeAttribute(attr)
			// 			await fn(this, target, query)
			// 		}
			// 	}
			// }

			// if (this.settings.log_render) console.log('searchOnPlaceAndRun:', count)
		// },

		/* Insert */

		loadTemplates: async function(entries) {
			let me = this;
			let promises = [];

			entries.forEach(entry =>
				promises.push(me._loadTemplate(entry))
			)

			return Promise.all(promises)
		},

		registerTemplateFromText: function(urlRel, text) {
			tpl = document.createElement('template');
			tpl.innerHTML = text;
			tpl.setAttribute('data-url', urlRel);

			let fanArea = document.getElementById(this.settings.local_area_id);

			if (!fanArea) {
				fanArea = document.createElement('div');
				fanArea.id = this.settings.local_area_id;
				document.body.append(fanArea);
			}

			fanArea.appendChild(tpl);
		},

		applyTemplate: function(target, url, opt, optMode = 0){
			return url instanceof fanstatic.Template
				? url.apply(target)
				: this._insertTemplate(target, url, opt, optMode, 'replaceChildren')
		},
		
		appendTemplate: function(target, url, opt, optMode = 0){
			return url instanceof fanstatic.Template
				? url.append(target)
				: this._insertTemplate(target, url, opt, optMode, 'append')
		},
		
		prependTemplate: function(target, url, opt, optMode = 0){
			return url instanceof fanstatic.Template
				? url.prepend(target)
				: this._insertTemplate(target, url, opt, optMode, 'prepend')
		},

		beforeTemplate: function(target, url, opt, optMode = 0){
			return url instanceof fanstatic.Template
				? url.before(target)
				: this._insertTemplate(target, url, opt, optMode, 'before')
		},

		afterTemplate: function(target, url, opt, optMode = 0){
			return url instanceof fanstatic.Template
				? url.after(target)
				: this._insertTemplate(target, url, opt, optMode, 'after')
		},

		// insert: function(target, url, opt, optMode = 0){
		// 	// return this._insertTemplate(target, url, opt, optMode, 'replaceChildren')
		// 	return this.apply(target, url, opt, optMode);
		// },

		replaceTemplate: function(target, url, opt, optMode = 0){
			return this._insertTemplate(target, url, opt, optMode, 'replaceElement')
		},

		// appendTemplate: function(...args){ return this.append(...args); },
		// prependTemplate: function(...args){ return this.prepend(...args); },
		// beforeTemplate: function(...args){ return this.before(...args); },
		// afterTemplate: function(...args){ return this.after(...args); },
		// // insertTemplate: function(...args){ return this.apply(...args); },
		// applyTemplate: function(...args){ return this.apply(...args); },
		// replaceTemplate: function(...args){ return this.replace(...args); },

		Template: function(url, opt, optMode = 0) {
			this.url = url;
			this.options = opt || {};
			this.optMode = optMode;

			this.assignData = function(assignment) {
				if (_fanstatic.TEMPLATE_OPTION_MODE.DATA == this.optMode) {
					Object.assign(this.options, assignment);
				}
				if (_fanstatic.TEMPLATE_OPTION_MODE.FULL == this.optMode) {
					this.options.data = Object.assign(this.options.data || {}, assignment);
				}
			};

			this.apply = async function(target) {
				return _fanstatic.applyTemplate(target, this.url, this.options, this.optMode);
			}

			this.append = async function(target) {
				return _fanstatic.appendTemplate(target, this.url, this.options, this.optMode);
			}

			this.prepend = async function(target) {
				return _fanstatic.prependTemplate(target, this.url, this.options, this.optMode);
			}

			this.before = async function(target) {
				return _fanstatic.beforeTemplate(target, this.url, this.options, this.optMode);
			}

			this.after = async function(target) {
				return _fanstatic.afterTemplate(target, this.url, this.options, this.optMode);
			}

			this.replace = async function(target) {
				return _fanstatic.replaceTemplate(target, this.url, this.options, this.optMode);
			}
		},

		/* PART */

		_insertPart: async function(el, frame, opt = {}, optMode, insertFn) {
			insertFn = insertFn + 'Template';

			return new Promise(async function (resolve) {
				const c = await fanstatic[insertFn](el, _fanstatic.resolvePartUrl(frame), opt, optMode);
				if (c.root) _fanstatic.elementStorage.set(c.root, _fanstatic.ELEMENT_STORAGE_KEYS.PART_CONTROLLER, c);
				resolve(c);
			});
		},

		getPartControllers: function(elements) {
			return Array.from(elements).map(elem => _fanstatic.elementStorage.get(elem, _fanstatic.ELEMENT_STORAGE_KEYS.PART_CONTROLLER));
		},

		resolvePartFrame: function(url) {
			const parts = url.split('/').reverse();

			return parts[1] + '.' + parts[0].substring(0, parts[0].lastIndexOf('.'));
		},
		resolvePartUrl: function(frame) {
			const baseUrl = frame.match(/^.+?:\/\//i) 
				? frame 
				: _fanstatic.settings.base_url + '/' + _fanstatic.settings.version + '/part-frames/'+frame.replace('.','/')+'.htm';
			
			return baseUrl;
		},

		applyPart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? frame.apply(el)
				: this._insertPart(el, frame, opt, optMode, 'apply');
		},
		replacePart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? frame.replace(el)
				: this._insertPart(el, frame, opt, optMode, 'replace');
		},
		appendPart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? frame.append(el)
				: this._insertPart(el, frame, opt, optMode, 'append');
		},
		prependPart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? frame.prepend(el)
				: this._insertPart(el, frame, opt, optMode, 'prepend');
		},
		beforePart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? frame.before(el)
				: this._insertPart(el, frame, opt, optMode, 'before');
		},
		afterPart: async function(el, frame, opt, optMode = 2) {
			return frame instanceof fanstatic.Part
				? this.afterContent(el, frame)
				: this._insertPart(el, frame, opt, optMode, 'after');
		},

		Part: function(frame, opt, optMode = 2) {
			this.frame = frame;
			this.options = opt || {};
			this.optMode = optMode;
			this.getData = function() {
				if (_fanstatic.TEMPLATE_OPTION_MODE.FULL == this.optMode) {
					if (!this.options.data) this.options.data = {};
					return this.options.data;
				}

				return this.options;
			};
			this.setScope = function(scope) {
				const data = this.getData();
				data.$scope = data.$scope || scope;
			};
			this.assignData = function(assignment) {
				if (_fanstatic.TEMPLATE_OPTION_MODE.DATA == this.optMode) {
					Object.assign(this.options, assignment);
				}
				if (_fanstatic.TEMPLATE_OPTION_MODE.FULL == this.optMode) {
					this.options.data = Object.assign(this.options.data || {}, assignment);
				}
			};

			this.apply = async function(target) {
				return _fanstatic.applyPart(target, this.frame, this.options, this.optMode);
			}

			this.append = async function(target) {
				return _fanstatic.appendPart(target, this.frame, this.options, this.optMode);
			}

			this.prepend = async function(target) {
				return _fanstatic.prependPart(target, this.frame, this.options, this.optMode);
			}

			this.before = async function(target) {
				return _fanstatic.beforePart(target, this.frame, this.options, this.optMode);
			}

			this.after = async function(target) {
				return _fanstatic.afterPart(target, this.frame, this.options, this.optMode);
			}

			this.replace = async function(target) {
				return _fanstatic.replacePart(target, this.frame, this.options, this.optMode);
			}
		},

		PartController: function(root) {
			const obj = this;

			Object.defineProperties(obj, {
				'root': {
					get() { return root },
					enumerable: true,
				},
				'scope': {
					get() { return root ? root.dataset.ptScope || null : null },
					enumerable: true,
				},
				'frame': {
					get() { return root ? root.dataset.ptFrame || null : null },
					enumerable: true,
				},
			});
			
			this.select = function(name) { return root ? root.querySelector(`[data-pt="${name}"]`) : null; };
			this.selectAll = function(name) { return root ? root.querySelectorAll(`[data-pt="${name}"]`) : []; };
			this.changeRoot = function(newRoot) {
				_fanstatic.elementStorage.set(newRoot, _fanstatic.ELEMENT_STORAGE_KEYS.PART_CONTROLLER, this);

				return root = newRoot 
			};
		},

		isTemplate: function(obj) {
			return this.instanceOfTemplate(obj) || this.instanceOfPart(obj);
		},

		instanceOfTemplate: function(obj) {
			return (obj instanceof _fanstatic.Template);
		},

		instanceOfPart: function(obj) {
			return (obj instanceof _fanstatic.Part)
		},

		_insertContent: async function(target, content, fnInsert = 'append') 
		{
			if (_fanstatic.isTemplate(content)){
				if (_fanstatic.instanceOfPart(content)) {
					return content[fnInsert](target, content.frame, content.options, content.optMode);
				}
				else {
					return content[fnInsert](target, content.url, content.options, content.optMode);
				}
			} 
			else if (typeof content === 'string') {
				if (['apply', 'replace'].includes(fnInsert)) target.textContent = content;
				if (['append', 'after'].includes(fnInsert)) target.textContent += content;
				if (['prepend', 'before'].includes(fnInsert)) target.textContent = content + target.textContent;

				return null;
			}
			else if (content instanceof HTMLCollection || content instanceof NodeList) {
				if (['apply'].includes(fnInsert)) {
					for (let elem of target.children) elem.remove();
					target.append(...content);
				}

				if (['append','prepend','before','after'].includes(fnInsert)) target[fnInsert](...content);

				if (['replace'].includes(fnInsert)) {
					target.replaceWith(...content);
				}
			}
			else if (content instanceof Node) {
				if (['apply'].includes(fnInsert)) {
					for (let elem of target.children) elem.remove();
					target.append(content);
				}

				if (['append','prepend','before','after'].includes(fnInsert)) target[fnInsert](content);

				if (['replace'].includes(fnInsert)) {
					target.replaceWith(content);
				}
			}
			else if (Array.isArray(content)) {
				const result = [];

				for (let content2 of content) {
					result.push(await this._insertContent(target, content2, 'append'));
				}

				return result;
			}
			else { // other type of object treated as jhtm object
				fanstatic[fnInsert + 'Html'](target, _fanstatic.renderJhtm(content));

				return null;
			}
		},
		
		applyContent: async function(target, content) {	
			return this._insertContent(target, content, 'apply');
		},

		appendContent: function(target, content) {
			return this._insertContent(target, content, 'append');
		},

		prependContent: function(target, content) {
			return this._insertContent(target, content, 'prepend');
		},

		beforeContent: function(target, content) {
			return this._insertContent(target, content, 'before');
		},

		afterContent: function(target, content) {
			return this._insertContent(target, content, 'after');
		},
		
		replaceContent: function(target, content) {
			return this._insertContent(target, content, 'replace');
		},

		removeLocalizedTemplates: function() {
			const localArea = document.getElementById(this.settings.local_area_id);
			
			if (localArea) localArea.remove();

			this._templateCustomerMap.clear();
		},
	})
		
	window.dispatchEvent(new CustomEvent('fanstatic.template.load'));
}

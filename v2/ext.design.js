{
	const _toStyleAttributesString = function(attributes) {
		return Object.entries(attributes).map(([k,v]) => `${k}:${v}`).join(';');
	}

	const _toClassAttributesString = function(attributes) {
		return attributes.join(' ');
	}

	const _toDataAttributesString = function(attributes, suffix = '') {
		return Object.entries(attributes).map(([k,v]) => {
			if (typeof v === 'object') {
				return _toDataAttributesString(v, suffix + k + '-');
			}

			return suffix + `${k}="${v}"`
		}).join(' ');
	}

	const _toAttributesString = function(attributes) {
		return Object.entries(attributes || {}).map(([k,v]) => {
			if ('data' === k && typeof v === 'object') {
				return _toDataAttributesString(v, 'data-');
			}
			else if ('aria' === k && typeof v === 'object') {
				return _toDataAttributesString(v, 'aria-');
			}
			else if ('style' === k && typeof v === 'object') {
				return 'style="' + _toStyleAttributesString(v) + '"';
			} 
			else if ('class' === k && Array.isArray(v)) {
				return 'class="' + _toClassAttributesString(v) + '"';
			}
			else if ('$' == k[0]) {
				return ''; // preserved for special usage
			} else {
				return `${k}="${v}"`;
			}
		}).join(' ');
	}

	const _emptyTags = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];

	Object.assign(fanstatic, {
		tagFillContains: function(obj, searchText) {
			return ('object' == typeof obj) && obj ? Object.entries(obj)[0][0].includes(searchText) : false;
		},
		renderJhtm: function(arr) {
			var html = '';
			
			if ('boolean' == typeof(arr) || undefined == arr) return html;
			if ('number' == typeof(arr)) return String(arr);
			if (!Array.isArray(arr) && typeof arr === 'object') arr = [arr];
			if (1 == arr.length && null == arr[0]) return html;
			
			for(let entry of arr) {
				if (typeof entry === 'string') {
					html += entry; /* sanitize html or object in user data orchestration level */
					continue;
				}
				else if (typeof entry === 'number') {
					html += String(entry);  /* sanitize html or object in user data orchestration level */
					continue;
				}

				if (false === !!entry) {
					continue;
				}

				entry = Object.entries(entry)[0];
				let tagFill = entry[0];
				let content = entry[1];
				let tagName = tagFill.split(' ')[0].toLowerCase();
				let innerHTML = '';

				if (false === !!content) {
					continue;
				}
				else if (typeof content === 'string') {
					innerHTML = content; /* sanitize html or object in user data orchestration level */
				}
				else if (typeof content === 'number') {
					innerHTML = String(content); /* sanitize html or object in user data orchestration level */
				}
				else if (Array.isArray(content) || typeof content === 'object') {
					innerHTML = this.renderJhtm(content);
				}

				if (_emptyTags.includes(tagName)) {
					html += `<${tagFill}>`;	
				}
				else {
					html += `<${tagFill}>${innerHTML}</${tagName}>`;
				}
			}

			return html
		},
		renderYhtm: function (yaml) {
			if (!window.jsyaml) {
				console.error('[Please load JS-YAML library first]');
			}

			var o = jsyaml.load(yaml)
			let html = this.renderJhtm(o)

			return html
		},
	});

	fanstatic.design = {
		element: function(tag, attributes = {}, items = true) {
			if (('object' != typeof attributes) || Array.isArray(attributes)) {
				items = attributes;
				attributes = {};
			}

			let tagFill = tag + ' ' +  _toAttributesString(attributes);

			return { [tagFill]: items };
		},
		tag: function() {
			return this.element(...arguments);
		},
		
		// Only 4 real tags available as direct method
		// <div> <span> <br> <hr> and <list>

		div: function(attributes = {}, items = true) {
			if (('object' != typeof attributes) || Array.isArray(attributes)) {
				items = attributes;
				attributes = {};
			}

			return this.element('div', attributes, items);
		},

		span: function(attributes = {}, items = true) {
			if (('object' != typeof attributes) || Array.isArray(attributes)) {
				items = attributes;
				attributes = {};
			}

			return this.element('span', attributes, items);
		},

		br: function(attributes = {}) {
			return this.element('br', attributes);
		},

		hr: function(attributes = {}) {
			return this.element('hr', attributes);
		},

		list: function(attributes = {}, secondaryAttributes = {}, model) {
			if (Array.isArray(attributes)) {
				model = attributes;
				attributes = {};
			}

			let listTag = attributes.$tag || model.listTag || 'ul';
			let itemTag = (['ul','ol'].includes(listTag)) ? 'li' : (secondaryAttributes.$tag || model.listItemTag || 'div');
			let tagFill = (listTag + ' data-ds="list" ' +  _toAttributesString(attributes));
			let result = {};
			let items = (Array.isArray(model) ? model : model.items) || [];

			result[tagFill] = items.map(item => {
				let obj = {};
				obj[itemTag + ' data-ds="listItem" ' +  _toAttributesString(secondaryAttributes)] = item;

				return obj;
			});

			return result;
		},

		unit: function(attributes = {}, model) {
			if (!model){
				if (Object.keys(attributes).some(k => 'cap' == k || 'head' == k || 'body' == k || 'foot' == k)) {
					model = attributes;
					attributes = {};
				}
				else { // for fully empty model
					model = {};
				}
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="unit" ' + _toAttributesString(attributes));
			let result = {
				[tagFill]: [],
			};

			if (1 == model.$mode) { // all
				if (!model.foot) model.foot = true;
				if (!model.cap) model.cap = true;
			}
			else if (2 == model.$mode) { // head and body only
				model.cap = false;
				model.foot = false;
			}
			else if (3 == model.$mode) { // head, body, foot
				if (!model.foot) model.foot = true;
				model.cap = false;
			}
			else if (4 == model.$mode) { // cap, head, body
				if (!model.cap) model.cap = true;
				model.foot = false;
			}

			if (model.cap) result[tagFill].push({[(model.$capTag || 'figure') + ' data-ds="cap"' + _toAttributesString(model.$capAttr)]: model.cap});
			if (model.head) result[tagFill].push({[(model.$headTag || 'div') + ' data-ds="head"' + _toAttributesString(model.$headAttr)]: model.head});
			if (model.body) result[tagFill].push({[(model.$bodyTag || 'div') + ' data-ds="body"' + _toAttributesString(model.$bodyAttr)]: model.body});
			if (model.foot) result[tagFill].push({[(model.$footTag || 'div') + ' data-ds="foot"' + _toAttributesString(model.$footAttr)]: model.foot});

			return result;
		},
		wrap: function(attributes = {}, item = true) {
			if (('object' != typeof attributes) || Array.isArray(attributes)) {
				item = attributes;
				attributes = {};
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="wrap" ' +  _toAttributesString(attributes));
			let result = {};

			result[tagFill] = item;

			return result;
		},
		axis: function(attributes = {}, model) {
			if (Array.isArray(attributes)) {
				model = attributes;
				attributes = {};
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="axis" ' +  _toAttributesString(attributes));
			let result = {};
			let items = (Array.isArray(model) ? model : model.items) || [];

			result[tagFill] = items;
			
			return result;
		},
		stack: function(attributes = {}, secondaryAttributes = {}, model) {
			if (Array.isArray(attributes)) {
				model = attributes;
				attributes = {};
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="stack" ' +  _toAttributesString(attributes));
			let result = {};
			let items = (Array.isArray(model) ? model : model.items) || [];

			result[tagFill] = items.map(item => {
				return fanstatic.tagFillContains(item, 'data-ds="item"')
					? item
					: {[(secondaryAttributes.$tag || model.itemTag || 'div') + ' data-ds="item" ' +  _toAttributesString(secondaryAttributes)]: item };
			});

			return result;
		},
		grid: function(attributes = {}, secondaryAttributes = {}, model) {
			if (Array.isArray(attributes)) {
				model = attributes;
				attributes = {};
				secondaryAttributes = {};
			}

			if (typeof attributes.style === 'object') {
				Object.assign(attributes.style, { display: 'grid' });
			} else {
				attributes.style = (attributes.style || '') + '; display: grid;';
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="grid" ' +  _toAttributesString(attributes));
			let result = {};
			let items = (Array.isArray(model) ? model : model.items) || [];

			result[tagFill] = items.map(item => {
				return fanstatic.tagFillContains(item, 'data-ds="item"')
					? item
					: { [(secondaryAttributes.$tag || model.itemTag || 'div') + ' data-ds="item" ' +  _toAttributesString(secondaryAttributes)]: item };
			});

			return result;
		},
		flex: function(attributes = {}, secondaryAttributes = {}, model) {
			if (Array.isArray(attributes)) {
				model = attributes;
				attributes = {};
				secondaryAttributes = {};
			}

			if (typeof attributes.style === 'object') {
				Object.assign(attributes.style, { display: 'flex' });
			} else {
				attributes.style = (attributes.style || '') + '; display: flex;';
			}

			let tagFill = ((attributes.$tag || 'div') + ' data-ds="flex" ' +  _toAttributesString(attributes));
			let result = {};
			let items = (Array.isArray(model) ? model : model.items) || [];

			result[tagFill] = items.map(item => {
				return fanstatic.tagFillContains(item, 'data-ds="item"') 
					? item
					: { [(secondaryAttributes.$tag || model.itemTag || 'div') + ' data-ds="item" ' +  _toAttributesString(secondaryAttributes)]: item };
			});

			return result;
		},
		placeholder: function(name = "", model = true) {
			let tagFill = `span data-ds-placeholder="${name}"`;
			
			return {[tagFill]: model}
		},
		escapeHtml: function(obj, rules = null) {
			if (Array.isArray(obj)) {
				for (let i in obj) {
					this.escapeHtml(obj[i], rules);
				}
			}
			else if (obj !== null && typeof obj == 'object') {
				const keys = Object.keys(obj);
			
				for (let k of keys) {
					if (typeof obj[k] == 'string') {
						const ruled = rules ? rules(k, obj[k]) : false;

						obj[k] = ruled || this.escapeHtml(obj[k]);
					}
					else {
						this.escapeHtml(obj[k], rules);
					}
				}
			}
		},
	};
	
	window.dispatchEvent(new CustomEvent('fanstatic.design.load', {
		detail: fanstatic.design
	}));
}

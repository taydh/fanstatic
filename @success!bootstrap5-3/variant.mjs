export async function init(opt)
{
	fanstatic.insertStyles([
		site.baseUrl.framework + `/css/stbs-5-3.css?` + fanstatic.trail(),
		site.baseUrl.variant + `/css/main.css?` + fanstatic.trail(),
	]);

	fanstatic.appendTemplate(
		document.body, fanstatic.getVersionedBaseUrl() + '/part-frames/action/back-to-top-button.html',
		{ tail_key: null }
	)

	Object.assign(fanstatic.visual.settings, {
		log_render: true,
		turn_delay: 300,
	})
	
	await fanstatic.appendTemplate(
		document.querySelector('#container'), // target element 
		site.baseUrl.design + '/templates/layout_page.htm',
		{
			data: {
				host_env: site.env,
			}
		}
	);
}

export async function setupPreviewModal (webframeModalArea) {
	const instantBaseUrl = site.env.design_base_url;
	const designMap = await site.designMap;

	// can stay asynchronous without await

	fanstatic.applyTemplate(webframeModalArea, site.baseUrl.variant + '/templates/modal.htm', {
		data: {
			fullscreen: true,
			idPreffix: 'DesignPreview',
			loadContent: async function(modalElem) {
				const headerActionsElem = modalElem.querySelector('.modal-header-actions');
				const bodyElem = modalElem.querySelector('.modal-body');
				const footerElem = modalElem.querySelector('.modal-footer');

				await fanstatic.applyTemplate(headerActionsElem, site.baseUrl.variant + '/templates/design_preview_header_actions.htm', {
					data: {
						modalElem: modalElem
					}
				});
				
				await fanstatic.applyTemplate(bodyElem, site.baseUrl.variant + '/templates/design_preview_webframe.htm', {
					data: {
						modalElem: modalElem
					}
				});

				const actionButtons = headerActionsElem.querySelectorAll('button')
				const iframeElem = bodyElem.querySelector('iframe');

				for (let button of actionButtons) {
					button.addEventListener('click', function(){
						iframeElem.style.maxWidth = this.dataset.maxWidth
					})
				}

				modalElem.addEventListener('hidden.bs.modal', function(ev) {
					iframeElem.src = 'about:blank';
					modalElem.querySelector('.modal-title').textContent = '...'
				})

				modalElem.addEventListener('show.bs.modal', async function(ev) {
					const variantString = site.usp.get('variant');
					const designParts = site.getDesignParts(variantString);
					const groupItem = designMap.groups.find(item => item.group == designParts.group);
					const designItem = groupItem.designs.find(item => item.name == designParts.design);
					const variantItem = designItem.variants.find(item => item.name == designParts.variant);
					
					const designIndexUrl = site.env.design_base_url + `/${groupItem.group}/@${designItem.name}/index.html`;

					modalElem.querySelector('.modal-category').textContent = groupItem.label + ' > ' + designItem.label
					modalElem.querySelector('.modal-title').textContent = variantItem.label;

					/* render footer on each show */

					const footerController = await fanstatic.applyTemplate(footerElem, site.baseUrl.variant + '/templates/design_preview_footer.htm', {
						renderer: 'mustache',
						model: {
							group: groupItem,
							design: designItem,
							variant: Object.assign({}, variantItem, {
								frameworks: variantItem.frameworks.map(f => designMap.frameworks.find(o => o.name == f)),
							}),
						},
					});

					const selModel = footerElem.querySelector('select[name=contentModel]');
					const selTheme = footerElem.querySelector('select[name=theme]');
					const selFramework = footerElem.querySelector('select[name=framework]');
					const checkMode = footerElem.querySelector('input#preview_switchCheckMode');

					[selModel, selTheme, selFramework].forEach(selectElem => {
						selectElem.addEventListener('change', async function(){
							const url = new URL(designIndexUrl);

							url.searchParams.set('instant_framework', selFramework.value);
							url.searchParams.set('instant_variant', variantItem.name);
							url.searchParams.set('instant_model', selModel.value);
							url.searchParams.set('instant_theme', selTheme.value);

							iframeElem.src = url.href;

							const frameUrlLink = footerElem.querySelector('#frameUrlLink');

							frameUrlLink.href = url.href;
						});
					});

					checkMode.addEventListener('change', async function() {
						if (this.checked) {
							iframeElem.style.colorScheme = 'dark';
						}
						else {
							iframeElem.style.colorScheme = 'light';
						}
					})

					/* trigger iframe src assignment by selModel change */

					selModel.dispatchEvent(new Event('change', { bubbles: true }));
				})
			}
		}
	})
};
{
	const _fanstatic = fanstatic;

	let _turnCount = 0;
	let style = document.createElement('style');
	
	style.dataset.note = 'Fanstatic Visual';
	style.innerHTML = `*[data-visual-hidden] { visibility: hidden; }`;
	document.head.appendChild(style);

	_fanstatic.command.registerCommand('viewport-enter-animate', function(elem) {
		let animation = elem.dataset.visualAnimation;
		let turn = 0;
		
		if (animation) {
			_fanstatic.visual.onEnterViewport(elem, function(){
				_turnCount++;
				
				let animate = function(){
					let classes = [
						'animate__animated',
						'animate__' + animation,
					];
					
					_turnCount--;

					elem.classList.add(...classes);
					elem.setAttribute('data-visual', 'ok');
					elem.removeAttribute('data-visual-hidden');
					elem.removeAttribute('data-visual-animation');
				};
				
				if (_fanstatic.visual.settings.turn_delay > 0) {
					window.setTimeout(animate, (_turnCount - 1) * _fanstatic.visual.settings.turn_delay);
				}
				else {
					animate();
				}
			})
		}
		else if ('ok' != elem.dataset.visual) {
			console.error('data-visual-animation attribute not found', elem);
		}
	})
	
	_fanstatic.visual = {
		settings: {
			turn_delay: 100,
			log_render: false,
		},
		isOnScreen: function(elem, allowElemBehind = false, allowElemAhead = false) {
			const scrollDist = document.documentElement.scrollTop;
			const elemOffset = window.scrollY + elem.getBoundingClientRect().top; 

			if (!allowElemBehind && !(elemOffset + elem.offsetHeight > scrollDist))
				return false;

			if (!allowElemAhead && !(scrollDist + window.innerHeight > elemOffset))
				return false;

			return true;
		},
		onEnterViewport: function(elem, handler, runOnce = true) {
			let me = this
			if (this.isOnScreen(elem)) {
				if (this.settings.log_render) console.log('[Visual]', 'already in viewport', elem)
				handler()
				return;
			}

			let evh = function() {
				if (me.isOnScreen(elem)) {
					if (me.settings.log_render) console.log('[Visual]', 'entering viewport', elem)
					handler()

					if (runOnce) window.removeEventListener('scroll', evh)
				}
			}

			window.addEventListener('scroll', evh)
		},
	}
	
	window.dispatchEvent(new CustomEvent('fanstatic.visual.load', {
		detail: _fanstatic.visual
	}));
}

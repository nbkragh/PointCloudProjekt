


// Register the event handler


function initEventHandlers(gl, canvas) {
	var eye = gl.nav.eye;
	var at = gl.nav.at;
	var up = gl.nav.up;
	// Initialize trackball
	var z_dir = vec3(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]);
	var eye_dist = Math.sqrt(z_dir[0] * z_dir[0] + z_dir[1] * z_dir[1] + z_dir[2] * z_dir[2]);
	var eye_dist_pan = vec3(eye_dist, 0, 0);
	var qrot = new Quaternion();
	var qinc = new Quaternion();
	qrot = qrot.make_rot_vec2vec(vec3(0, 0, 1), normalize(z_dir));
	var qrot_inv = new Quaternion(qrot);
	up = qrot_inv.apply(up);
	var dragging = false;         // Dragging or not
	var lastX = -1, lastY = -1;   // Last position of the mouse
	var current_action = 0;       // Actions: 0 - none, 1 - orbit, 2 - dolly, 3 - pan

	canvas.onwheel = function(event){
		eye_dist_pan[0] += (event.deltaY/1000) * eye_dist_pan[0]
		eye_dist_pan[0] = Math.max(eye_dist_pan[0], 0.01);
		gl.Vvalues = updateVvalues(at, eye_dist_pan, qrot);
		event.preventDefault();
	}

	canvas.oncontextmenu = function (ev) { ev.preventDefault(); };

	canvas.onmousedown = function (ev) {   // Mouse is pressed
		ev.preventDefault();
		var x = ev.clientX, y = ev.clientY;
		// Start dragging if a mouse is in <canvas>
		var rect = ev.target.getBoundingClientRect();
		
		current_action = ev.button + 1;
		// man skal holde ctrl ned for at orbit trackball
		if(current_action == 1 && !ev.ctrlKey){
			current_action = -1;
		}
		if (rect.left <= x && x < rect.right && rect.top <= y && y < rect.bottom
			&& (current_action < 4 && current_action > 0)
			) {
			lastX = x; lastY = y;
			dragging = true;
		}
	};
	// Mouse is released
	document.body.onmouseup = function (ev) {
		qinc.setIdentity();
		dragging = false;
		current_action = 0;
	}; 

	var g_last = Date.now();
	canvas.onmousemove = function (ev) {
		var x = ev.clientX, y = ev.clientY;

		var rect = ev.target.getBoundingClientRect();
		if(!gl.cameramoving) pickPixel(ev);
		//document.getElementById("pointing").innerText = "x: "+X+"  y: "+Y;
		if (dragging) {
			var now = Date.now();
			var elapsed = now - g_last;
			if (elapsed > 20) {
				g_last = now;
				var rect = ev.target.getBoundingClientRect();
				var s_x = ((x - rect.left) / rect.width - 0.5) * 2;
				var s_y = (0.5 - (y - rect.top) / rect.height) * 2;
				var s_last_x = ((lastX - rect.left) / rect.width - 0.5) * 2;
				var s_last_y = (0.5 - (lastY - rect.top) / rect.height) * 2;
				switch (current_action) {
					case 1: { // orbit
						var v1 = vec3(s_x, s_y, project_to_sphere(s_x, s_y));
						var v2 = vec3(s_last_x, s_last_y, project_to_sphere(s_last_x, s_last_y));
						qinc = qinc.make_rot_vec2vec(normalize(v1), normalize(v2));
					}
						break;
					case 2: { // dolly
						eye_dist_pan[0] += (s_y - s_last_y) * eye_dist_pan[0]
						eye_dist_pan[0] = Math.max(eye_dist_pan[0], 0.01);
					}
						break;
					case 3: { // pan
						eye_dist_pan[1] += (s_x - s_last_x) * eye_dist_pan[0] * 0.25;
						eye_dist_pan[2] += (s_y - s_last_y) * eye_dist_pan[0] * 0.25;
					}
						break;
				}
				lastX = x, lastY = y;
				gl.Vvalues = updateVvalues(at, eye_dist_pan, qrot);
				
			} 
		}else{
				//gl.cameramoving = false;
			}
	};
	function project_to_sphere(x, y) {
		var r = 2;
		var d = Math.sqrt(x * x + y * y);
		var t = r * Math.sqrt(2);
		var z;
		if (d < r) // Inside sphere
			z = Math.sqrt(r * r - d * d);
		else if (d < t)
			z = 0;
		else       // On hyperbola
			z = t * t / d;
		return z;
	}

	function updateVvalues(lookat, eye_dist_pan, qrot){
		qrot = qrot.multiply(qinc);
		var rot_up = qrot.apply(up);
		var right = qrot.apply(vec3(1, 0, 0));

		var centre = vec3(
			lookat[0] - right[0] * eye_dist_pan[1] - rot_up[0] * eye_dist_pan[2],
			lookat[1] - right[1] * eye_dist_pan[1] - rot_up[1] * eye_dist_pan[2],
			lookat[2] - right[2] * eye_dist_pan[1] - rot_up[2] * eye_dist_pan[2]
		);
		var rot_eye = qrot.apply(vec3(0, 0, eye_dist_pan[0]));
		gl.cameramoving = true;
		
		return lookAt(
			vec3(rot_eye[0] + centre[0], rot_eye[1] + centre[1], rot_eye[2] + centre[2]),
			vec3(centre[0], centre[1], centre[2]),
			vec3(rot_up[0], rot_up[1], rot_up[2])
		);
	}

	canvas.onclick = function(event){
		if(!gl.cameramoving){
			const pixel = pickPixel(event);
			const clickedSegmentIndex = pixel[3] & gl.alphaComponent.segmentidbits;
			if(document.getElementById('toggle_single').checked 
			&& clickedSegmentIndex < 255 && clickedSegmentIndex > 0
			&& gl.chosenAnnotationIndex !== null){
				// TODO håndter hvis der klikkes med samme farve valgt som punktet har i forvejen
				handleSinglePointChange(pixel);
/*				const key = ''+pixel[0]+''+pixel[1]+''+pixel[2];	
				var singlesIndex;
				var priorColorIndex;
				const mappedPriorSinglesIndex = gl.data.singlePointCoordToIndex.get(key);
				if(mappedPriorSinglesIndex){ // er dette single punkt allerede i bufferen?
					
					singlesIndex = mappedPriorSinglesIndex;
					priorColorIndex = gl.data.singlePointColorIndices[singlesIndex];
					updatePointInSinglesBufferData(gl, singlesIndex, gl.chosenAnnotationIndex, null )
				} else{
					singlesIndex = gl.data.singlePointNext;
					priorColorIndex = clickedAnnotationIndex;
					addPointToSinglesBufferData(gl, pixel);
				}
				
				gl.history.doSinglesChange(singlesIndex, priorColorIndex ,gl.chosenAnnotationIndex, clickedAnnotationIndex)
*/
			}else if(clickedSegmentIndex < 255 && clickedSegmentIndex > 0 && gl.chosenAnnotationIndex !== null){ 
				//const priorAnnotationIndex = gl.data.segmentToAnnotationMapping[clickedSegmentIndex];
				//gl.data.segmentToAnnotationMapping[clickedSegmentIndex] = gl.chosenAnnotationIndex;
				handleSegmentToAnnotionChange(gl, clickedSegmentIndex);
				//gl.history.doSegmentsChange(clickedSegmentIndex, priorAnnotationIndex,gl.chosenAnnotationIndex);
			}
		
		}
	};

	window.onkeydown = function(event){
		if(event.ctrlKey && event.keyCode === 90){
			event.preventDefault();
			var prior = gl.history.undoChange();
			console.log("crtil+z: ", prior)
			if(prior?.type === "segments"){
				updateSegmentToAnnotionTextureData(gl,prior.id,prior.from);
			}else if(prior !== null){
				updatePointInSinglesBufferData(gl, prior.id, prior.from, prior.original);
			}

		}	
	};
}

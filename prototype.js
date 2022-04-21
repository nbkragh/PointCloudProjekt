window.onload = function () {
    var canvas = document.getElementById("c");
    gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
    if (!gl) {
        console.log("no gl : " + gl)
    }
    if (!gl.getExtension('EXT_color_buffer_float')) {console.log('Warning: Unable to use extension EXT_color_buffer_float');}
	gl.canvas = canvas;
	
	fps = new FPS(window,document);
	

	gl.buffers = {};
	gl.bufferPointLimit = 100000;
	gl.downloadResult = null;	
	gl.downloading = false;
	gl.cameramoving = false;
	gl.data = {};
	gl.data.pointlimit = 5*gl.bufferPointLimit;
	gl.data.indices = new Uint32Array(gl.bufferPointLimit);
	gl.data.vertices = new Float32Array(gl.bufferPointLimit*3);
	gl.data.realColors = new Float32Array(gl.bufferPointLimit*3);
	gl.data.segmentIndices = new Float32Array(gl.bufferPointLimit);
	gl.data.hashIds = new BigInt64Array(gl.bufferPointLimit);
	gl.data.singlePointVertices = Float32Array.from([0,0,0,0,0,0]); 
	gl.data.singlePointColors = Float32Array.from([1,0,0,0,0,1]);
	gl.data.annotationColors = Array();				// Array index = Annotation index
	gl.data.segmentToAnnotationMapping = Array();	//Array index = segmentindex, Array value = Annotation index
	gl.chosenAnnotationIndex = null;
	gl.packageList = {};
	gl.datalist = new List();
	gl.bufferempty = true;
	gl.lastdrawingsize = 0;
	gl.nextPackage = 0;
	gl.history;
	gl.AnnotationsSidebar = new AnnotationsSidebar(gl);


	setup(gl)
	initEventHandlers(gl, canvas);

	var path = "model/distribute/lobby_1/Annotations/output/";
	loadSegments(gl, path);
	
	tick();
	function tick(){
		if(!gl.downloading) download(gl, path);
		update(gl);
		requestAnimationFrame(tick, canvas);
		fps.frames++;
	}


	function update(gl){
		if(gl.bufferempty){
			console.log('buffer empty')
			gl.bufferempty = false;
			let data = gl.datalist.pop();
			if(data !== null){
				setBuffers(gl, data);
				drawCloudData(gl,data.length);
			}
		}
		if(gl.cameramoving){
			gl.nextPackage = 0;
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.progressive_FrameBuffer);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			drawCloudData(gl,gl.lastdrawingsize);
			gl.cameramoving = false;
		}else if(gl.datalist.datasize > 0){
			//console.log('business as usual')
			const data = gl.datalist.pop();
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			setBuffers(gl);
			drawCloudData(gl,data.length);
		
		} 
		function setBuffers(gl){
			gl.bindVertexArray(gl.buffers.progressiveVAO);
			
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.vertices);
			gl.bufferData(gl.ARRAY_BUFFER, gl.data.vertices,gl.STATIC_DRAW );
			
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.realColors);
			gl.bufferData(gl.ARRAY_BUFFER, gl.data.realColors,gl.STATIC_DRAW );
					
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.segmentColorIndices);
			gl.bufferData(gl.ARRAY_BUFFER, gl.data.segmentIndices,gl.STATIC_DRAW);

			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
			gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gl.data.indices,gl.STATIC_DRAW);

			

		}	
		function drawCloudData(gl, to){
			gl.lastdrawingsize = to;
			gl.useProgram(gl.progressive_program);
			gl.bindVertexArray(gl.buffers.progressiveVAO);
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.progressive_FrameBuffer);
			gl.uniformMatrix4fv(gl.V, false, flatten(gl.Vvalues));
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.drawElements(gl.POINTS, to, gl.UNSIGNED_INT, 0);
			

			gl.useProgram(gl.picking_program);
			gl.uniformMatrix4fv(gl.pV, false, flatten(gl.Vvalues));
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.drawElements(gl.POINTS, to, gl.UNSIGNED_INT, 0);
			
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.useProgram(gl.canvas_program);
			gl.bindVertexArray(gl.buffers.canvasVAO);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.drawElements(gl.TRIANGLE_STRIP, 4, gl.UNSIGNED_BYTE, 0);
		}
	}
	var printtest = true;
	const stepSize = 2;
	const invStepSize = 1/stepSize;
	const offset = [0,0,0];
	const niveau = 0;

	////////////////////////////////////////////////////
	const hashtestobject = Object();

	async function download(gl, path){
		gl.downloading = true;
		if(Object.keys(gl.packageList).length === 0){
			await fetch('packageslist.json').then(response => {
				return response.json();
			}, error => {
				console.error('error fetching packageslist.json: ',error)
			}).then( data =>{
				gl.packageList = data;
			}); 
		}
		if(gl.nextPackage < gl.packageList.files?.length){ // more non-rendered packages ?
			await fetch(path+gl.packageList.files[gl.nextPackage++].name).then(response => {
				return response.text();
			}, error => {
				gl.downloadResult = null; gl.data = null;
				console.error('error fetching text file: ',error)
			}).then( text => {
				gl.downloadResult = parsePackageData(text, gl);
				toBufferData(gl.downloadResult, gl);
			})
		}
		gl.downloading = false;


		function parsePackageData(requestResponse, gl){
			var lines = requestResponse.split('\n');
			lines.push(null); 
			var index = 0;
			var result = new Array();
			var line;         

			while ((line = lines[index++]) != null) {
				words = line.trim().split(/\s+/);
				if(words[0][0] !== '#' && words.length >= 3){
					words.forEach(word => {word = parseFloat(word);});
					result.push(words);
				}
			}
			gl.numberofDataLines = lines.length;
			return result;
		}
		
		function toBufferData(result, gl){
			while( gl.data.pointlimit - gl.datalist.datasize < result.length){ // er der plads til den nye data?
				setTimeout(()=>{}, 1000)
			}	
				
			let verticeindex = 0
			let colorindex =  0
			for (let lineindex = 0; lineindex < result.length; lineindex++) {

				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][0]).toPrecision(4);
				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][1]).toPrecision(4);
				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][2]).toPrecision(4);
				
				gl.data.realColors[colorindex++] = result[lineindex][3];
				gl.data.realColors[colorindex++] = result[lineindex][4];
				gl.data.realColors[colorindex++] = result[lineindex][5];

				
				/*let hash = pointTo64bit([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
				if(hashtestobject[hash] === undefined){
					hashtestobject[hash] = Array();
					hashtestobject[hash].push(hash.toString(2).length)
					hashtestobject[hash].push(hash.toString(2))
				}
				hashtestobject[hash].push([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
				*/
				gl.data.indices[lineindex] = lineindex;
				gl.data.segmentIndices[lineindex] = result[lineindex][6];
				gl.data.length = lineindex;
			}
			gl.datalist.add(gl.data);
			
			if(printtest){
				printtest = false;
				console.log(hashtestobject)
			}
		}
		function pointTo64bit(point){

										// get bitwise 2 compliment representaiton
			let x = (Math.floor((point[0] - offset[0]) * invStepSize  ) >>> 0 ).toString(2)
			// truncate into bit number of 20 ciphers
			x = x.substring(x.length-20).padStart(20,'0')
			let y = (Math.floor((point[1] - offset[1]) * invStepSize  ) >>> 0 ).toString(2)
			y = y.substring(y.length-20).padStart(20,'0')
			let z = (Math.floor((point[2] - offset[2]) * invStepSize  ) >>> 0 ).toString(2)
			z = z.substring(z.length-20).padStart(20,'0')
			return BigInt.asUintN(64,BigInt('0b'+x+y+z));

			/**
			(UInt64)((point.X - offset.X ) * InvStepSize [level]) << 40 & 0xFFFFF0000000000 |
			(UInt64)((point.Y - offset.Y ) * InvStepSize [level]) << 20 & 0xFFFFF00000 |
			(UInt64)((point.Z - offset.Z ) * InvStepSize [level]) & 0xFFFFF

			*/
		}
	}
}
async function loadSegments(gl, path){
	gl.downloading = true;
	await fetch(path+'annotations.json').then(response => {
		return response.json();
	}).then( data =>{
		var names = Array();
		Object.keys(data).forEach(key => {
			gl.data.annotationColors[key] = data[key].color;
			gl.data.segmentToAnnotationMapping[key] = key;
			names[key] =  data[key].name;
			gl.AnnotationsSidebar.addElement(key, data[key].name, [...data[key].color]);
		});
		gl.history = new History(gl.data.segmentToAnnotationMapping,names, null);
		
		setSegmentToAnnotionTextureData(gl);
		setAnnotationColorsTextureData(gl);
		gl.cameramoving = false;
		gl.downloading = false;
	}); 



	function addAnnotationColorLI(id, name, color){
		var container = document.getElementById("annotationtiles");
		var newSegmentTile = document.createElement("li");
		newSegmentTile.innerText = id+" "+name;
		newSegmentTile.id = "annotationid_"+id;
		newSegmentTile.className = "annotationtile"
		newSegmentTile.style.backgroundColor = "rgb("+color[0]*255+","+color[1]*255+","+color[2]*255+")";
		var button = document.createElement("button");
		button.innerText = "annotate with";
		button.onclick = segmentButtonOnclick;
		newSegmentTile.appendChild(button);
		container.appendChild(newSegmentTile);

		function segmentButtonOnclick(event){
			var annotationID = event.target.parentElement.id.split("_")[1];
			gl.chosenAnnotationIndex = annotationID;
		}
	}
	function setAnnotationColorsTextureData(gl){
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.annotationColorsTexture);
		
		segmentColors = Float32Array.from(gl.data.annotationColors.flat());
		// void gl.texImage2D(target, level, internalformat, width, height, border, format, type, ImageData source);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, 1,  segmentColors.length/3, 0, gl.RGB, gl.FLOAT, segmentColors);
		
	}
}
	////////////// brugt af canvas.onclick i navigation.js
function setSegmentToAnnotionTextureData(gl){
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D,gl.segmentsToAnnotationsTexture);
	annotations = Uint32Array.from(gl.data.segmentToAnnotationMapping);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32UI , 1, annotations.length, 0, gl.RED_INTEGER, gl.UNSIGNED_INT, annotations);
	gl.cameramoving = true;
}



//////////////////////////////////////////////////////////////////////////// PICKING

function pickPixel(event) {
	var rect = event.target.getBoundingClientRect();
	var x = event.clientX - rect.left;
	var y = rect.bottom - event.clientY;
	var texel = new Float32Array(4);
	
	gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
	gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, texel);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);

	if(gl?.data?.annotationColors.length > 0){ // are they even loaded ?
		var colorMapIndex = texel[3]
		var csscolor = "rgb("+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[colorMapIndex]][0]*255).toString()+", "
			+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[colorMapIndex]][1]*255).toString()+", "
			+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[colorMapIndex]][2]*255).toString()+")" ;
		document.getElementById("sample").style.backgroundColor = csscolor
		
		gl.data.singlePointVertices = Float32Array.from([texel[0],texel[1],texel[2]]);
		document.getElementById("sampledata").innerHTML = ""+texel[0]+" , "+texel[1]+" , "+texel[2];
	}
	drawUpdatedSingles();
	

	return colorMapIndex;

	function drawUpdatedSingles(){
		gl.useProgram(gl.singles_program);
		gl.bindVertexArray(gl.buffers.singlesVAO);
		gl.uniformMatrix4fv(gl.sV, false, flatten(gl.Vvalues));
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointVertices);
		gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointVertices,gl.STATIC_DRAW );
		gl.drawElements(gl.POINTS, 1, gl.UNSIGNED_SHORT, 0);
	}
}

//////////////////////////////////////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////// SETUP //////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////


function setup(gl){
	
	gl.enable(gl.DEPTH_TEST);
	gl.clearColor(1.0, 1.0, 1.0, 0.0);
	
	gl.nav = {};
	gl.nav.eye = vec3(-10.0, 2.0, -2.0);
	gl.nav.at = vec3(0, 1,-2);
	gl.nav.up = vec3(0.0, 1.0, 0.0);
	
	gl.Mvalues = mult(rotateX(90),rotateZ(90));
    gl.Vvalues = lookAt(gl.nav.eye, gl.nav.at, gl.nav.up);
    gl.Pvalues = perspective(30, 1, 1, 100);

///////////////////////////////////////////////////////  BUFFERS /////////////////////////////////
	(function initBuffers(gl) {
		///////////////////////////////////////////////// CANVAS
		gl.canvas_program = initShaders(gl, "canvas-vertex-shader", "canvas-fragment-shader");
		gl.useProgram(gl.canvas_program);
		gl.buffers.canvasVAO = gl.createVertexArray();
		gl.bindVertexArray(gl.buffers.canvasVAO);
		gl.buffers.canvas_vertices = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.canvas_vertices, new Float32Array([
			-1, 1,
			-1, -1,
			1, 1,
			1, -1
		 ]), 2, gl.FLOAT, 'a_Position', gl.canvas_program,gl.STATIC_DRAW)) {return -1}
		

		gl.buffers.canvas_textureCoordinates = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.canvas_textureCoordinates,new Float32Array([
			0, 1,
			0, 0,
			1, 1,
			1, 0
		]), 2, gl.FLOAT, 'a_Texcoord', gl.canvas_program,gl.STATIC_DRAW)) {return -1}

		gl.buffers.canvasIndex = gl.createBuffer();
		if (!gl.buffers.canvasIndex ) return -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.canvasIndex );
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,Uint8Array.from([0,1,2,3]), gl.STATIC_DRAW); 
		

		//////////////////////////////////////////////// PREOGRESSIVE
		gl.progressive_program = initShaders(gl, "progressive-vertex-shader", "progressive-fragment-shader");
		gl.M = gl.getUniformLocation(gl.progressive_program, "M");
		gl.V = gl.getUniformLocation(gl.progressive_program, "V");
		gl.P = gl.getUniformLocation(gl.progressive_program, "P");
		gl.useProgram(gl.progressive_program);
		gl.uniformMatrix4fv(gl.M, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.P, false, flatten(gl.Pvalues));
		
		gl.buffers.progressiveVAO = gl.createVertexArray()
		gl.bindVertexArray(gl.buffers.progressiveVAO);

		gl.buffers.vertices = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.vertices, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		gl.buffers.realColors = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.realColors, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_RealColor', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		gl.buffers.segmentColorIndices = gl.createBuffer();
		if (!initArrayBuffer(gl, gl.buffers.segmentColorIndices, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT, 1, gl.FLOAT, 'a_SegmentTexCoord', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		
		
		gl.buffers.index = gl.createBuffer();
		if (!gl.buffers.index) return -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gl.bufferPointLimit*Uint32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata

		//////////////////////////////// PICKING

		gl.picking_program = initShaders(gl, "picking-vertex-shader", "picking-fragment-shader");
		gl.pM = gl.getUniformLocation(gl.picking_program, "M");
		gl.pV = gl.getUniformLocation(gl.picking_program, "V");
		gl.pP = gl.getUniformLocation(gl.picking_program, "P");
		gl.useProgram(gl.picking_program);
		gl.uniformMatrix4fv(gl.pM, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.pP, false, flatten(gl.Pvalues));	

		//////////////////////////////////////// SINGLES
		
		gl.singles_program = initShaders(gl, "singles-vertex-shader", "singles-fragment-shader");
		gl.sM = gl.getUniformLocation(gl.singles_program, "M");
		gl.sV = gl.getUniformLocation(gl.singles_program, "V");
		gl.sP = gl.getUniformLocation(gl.singles_program, "P");
		gl.useProgram(gl.singles_program);
		gl.uniformMatrix4fv(gl.sM, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.sP, false, flatten(gl.Pvalues));

		gl.buffers.singlesVAO = gl.createVertexArray()
		gl.bindVertexArray(gl.buffers.singlesVAO);

		gl.buffers.singlePointVertices = gl.createBuffer()
		if (!initArrayBuffer(gl,gl.buffers.singlePointVertices, 2*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.singles_program,gl.STATIC_DRAW)) {return -1}
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointVertices);
		gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointVertices,gl.STATIC_DRAW );
		
		gl.buffers.singlePointColors = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.singlePointColors, 2*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_RealColor', gl.singles_program,gl.STATIC_DRAW)) {return -1}
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointColors);
		gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointColors,gl.STATIC_DRAW );
		

		gl.buffers.singlesIndex = gl.createBuffer();
		if (!gl.buffers.singlesIndex) return -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlesIndex);
		var singepointelement = Uint16Array.from([0,1])
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,singepointelement, gl.STATIC_DRAW); 
		
		return 0;

		function initArrayBuffer(gl, buffer, data, num, type, attribute, program, drawmethod) {
			// Create a buffer object
			if (!buffer) {
				console.log('Failed to create the buffer object');
				return false;
			}
			// Write data into the buffer object
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.bufferData(gl.ARRAY_BUFFER, data, drawmethod); //DYNAMIC_DRAW for buffersubdata
			// Assign the buffer object to the attribute variable
			var a_attribute = gl.getAttribLocation(program, attribute);
			if (a_attribute < 0) {
				console.log('Failed to get the storage location of ' + attribute);
				return false;
			}
			gl.vertexAttribPointer(a_attribute, num, type, false, 0, 0);
			// Enable the assignment of the buffer object to the attribute variable
			gl.enableVertexAttribArray(a_attribute);

			gl.bindBuffer(gl.ARRAY_BUFFER, null);

			return true;
		}
	})(gl);
///////////////////////////////////////////////////// TEXTURES
	(function initAnnotationColorsTexture(gl){
		gl.annotationColorsTexture = gl.createTexture();
		gl.useProgram(gl.progressive_program);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.annotationColorsTexture);
		//setAnnotationColorsTextureData(gl)
		
		gl.uniform1i(gl.getUniformLocation(gl.progressive_program, "annotationColorTexture"), 0);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		//void gl.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, GLintptr offset);
		//gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, segmentColors.length*Uint8Array.BYTES_PER_ELEMENT, gl.RGBA, gl.FLOAT, segmentColors);
		
	})(gl);

	(function initSegmentsToAnnotationsTexture(gl){
		gl.segmentsToAnnotationsTexture = gl.createTexture();
		gl.useProgram(gl.progressive_program);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D,gl.segmentsToAnnotationsTexture);
		//setSegmentToAnnotionTextureData(gl)
		gl.uniform1i(gl.getUniformLocation(gl.progressive_program, "segmentToAnnotationTexture"), 1);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);

	(function initProgressiveTexture(gl){
		gl.progressiveTexture = gl.createTexture();
		gl.useProgram(gl.canvas_program);
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D,gl.progressiveTexture);
		gl.uniform1i(gl.getUniformLocation(gl.canvas_program, "u_progressive_texture"), 2);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);

	(function initSinglepointsTexture(gl){
		gl.singlepointsTexture = gl.createTexture();
		gl.useProgram(gl.canvas_program);
		gl.activeTexture(gl.TEXTURE3);
		gl.bindTexture(gl.TEXTURE_2D,gl.singlepointsTexture);
		gl.uniform1i(gl.getUniformLocation(gl.canvas_program, "u_singlepoints_texture"), 3);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);

	/////////////////////////////////////////////////// FRAMEBUFFERS
	(function initPickingFrameBuffer(gl){
	
		const width = gl.canvas.width; const height = gl.canvas.height;
		// Create a texture to render to
		gl.pickingTexture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, gl.pickingTexture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		
		
		const level = 0;
		const internalFormat = gl.RGBA32F;
		const border = 0;
		const format = gl.RGBA;
		const type = gl.FLOAT;
		const data = null;
		gl.texImage2D(gl.TEXTURE_2D, level, internalFormat,
						width, height, border,
						format, type, data);
	
		// create a depth renderbuffer
		gl.depthBuffer = gl.createRenderbuffer();
		gl.bindRenderbuffer(gl.RENDERBUFFER, gl.depthBuffer);
		gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
		
		
		// Create and bind the framebuffer
		gl.pickingFrameBuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
		
		gl.framebufferTexture2D(gl.FRAMEBUFFER,  gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.pickingTexture, level);
		
		// make a depth buffer and the same size as the targetTexture
		gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, gl.depthBuffer);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		
	})(gl);

	(function initProgressiveFrameBuffer(gl){
		const width = gl.canvas.width, height = gl.canvas.height;
	
		gl.progressive_depthBuffer = gl.createRenderbuffer();
		gl.bindRenderbuffer(gl.RENDERBUFFER, gl.progressive_depthBuffer);
		gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
		
		
		gl.bindTexture(gl.TEXTURE_2D,gl.progressiveTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, gl.canvas.width,  gl.canvas.height, 0, gl.RGBA, gl.FLOAT, null);
		// Create and bind the framebuffer
		gl.progressive_FrameBuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, gl.progressive_FrameBuffer);
		
		
		gl.framebufferTexture2D(gl.FRAMEBUFFER,  gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.progressiveTexture, 0);
		
		// make a depth buffer and the same size as the targetTexture
		gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, gl.progressive_depthBuffer);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		
	})(gl);
}

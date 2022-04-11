window.onload = function () {
	
    var canvas = document.getElementById("c");
    gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
    if (!gl) {
        console.log("no gl : " + gl)
    }
	gl.enable(gl.DEPTH_TEST);
	gl.clearColor(1.0, 1.0, 1.0, 0.0);
	
	gl.nav = {};
	gl.nav.eye = vec3(-10.0, 2.0, -2.0);
	gl.nav.at = vec3(0, 1,-2);
	gl.nav.up = vec3(0.0, 1.0, 0.0);
	
	gl.Mvalues = mult(rotateX(90),rotateZ(90)); 
    gl.Vvalues = lookAt(gl.nav.eye, gl.nav.at, gl.nav.up);
    gl.Pvalues = perspective(30, 1, 1, 100);
	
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
	gl.data.segmentColorIndices = new Float32Array(gl.bufferPointLimit);
	gl.data.hashIds = new BigInt64Array(gl.bufferPointLimit);
	gl.data.colorMap = Array();
	gl.changeColorTo = Float32Array.from([0.0,0.0,0.0])
	gl.packageList = {};
	gl.datalist = new List();
	gl.bufferempty = true;
	gl.lastdrawingsize = 0;
	gl.nextPackage = 0;

	initEventHandlers(gl, canvas);
	gl.program = initShaders(gl, "vertex-shader", "fragment-shader");
	gl.M = gl.getUniformLocation(gl.program, "M");
    gl.V = gl.getUniformLocation(gl.program, "V");
    gl.P = gl.getUniformLocation(gl.program, "P");
	gl.useProgram(gl.program);
	gl.uniformMatrix4fv(gl.M, false, flatten(gl.Mvalues));
	gl.uniformMatrix4fv(gl.P, false, flatten(gl.Pvalues));
	
	gl.picking_program = initShaders(gl, "picking-vertex-shader", "picking-fragment-shader");
	gl.pM = gl.getUniformLocation(gl.picking_program, "M");
    gl.pV = gl.getUniformLocation(gl.picking_program, "V");
    gl.pP = gl.getUniformLocation(gl.picking_program, "P");
	gl.useProgram(gl.picking_program);
	gl.uniformMatrix4fv(gl.pM, false, flatten(gl.Mvalues));
	gl.uniformMatrix4fv(gl.pP, false, flatten(gl.Pvalues));
	

	initVertexBuffers(gl);
	gl.bindVertexArray(gl.buffers.vao);
	initPickingFrameBuffer(gl, canvas);
	var path = "model/distribute/lobby_1/Annotations/output/";
	loadSegments(gl, path);
	
	//update(gl);
	tick();
	function tick(){
		if(!gl.downloading) download(gl, path);
		update(gl);
		requestAnimationFrame(tick, canvas);
	}


	function update(gl){
		if(gl.bufferempty){
			console.log('buffer empty')
			gl.bufferempty = false;
			let data = gl.datalist.pop();
			if(data !== null){
				setBuffers(gl, data);
				draw(gl,data.length);
			}
		}
		if(gl.cameramoving){
			//console.log('camera is moving')
			gl.packageList.started = false;
			gl.nextPackage = 0;

			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			draw(gl,gl.lastdrawingsize);
			gl.cameramoving = false;
		}else if(gl.datalist.datasize > 0){
			//console.log('business as usual')
			const data = gl.datalist.pop();
			setBuffers(gl, data);
			draw(gl,data.length);
		
		} 
		function setBuffers(gl, data){
			gl.bindVertexArray(gl.buffers.vao);

			//void gl.bufferData(target, ArrayBufferView srcData, usage);
			
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.vertices);
			gl.bufferData(gl.ARRAY_BUFFER, data.vertices,gl.STATIC_DRAW );
			
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.realColors);
			gl.bufferData(gl.ARRAY_BUFFER, data.realColors,gl.STATIC_DRAW );
					
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.segmentColorIndices);
			gl.bufferData(gl.ARRAY_BUFFER, data.segmentColorIndices,gl.STATIC_DRAW);

			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
			gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices,gl.STATIC_DRAW);

		}	
		function draw(gl, to){
			gl.lastdrawingsize = to;
			gl.useProgram(gl.program);
			gl.uniformMatrix4fv(gl.V, false, flatten(gl.Vvalues));
			gl.drawElements(gl.POINTS, to, gl.UNSIGNED_INT, 0);
			
			gl.useProgram(gl.picking_program);
			gl.uniformMatrix4fv(gl.pV, false, flatten(gl.Vvalues));
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
			
			//gl.viewport(0, 0, canvas.width, canvas.height);
			gl.drawElements(gl.POINTS, to, gl.UNSIGNED_INT, 0);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		}
	}
	var testi = true;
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
		if(gl.nextPackage < gl.packageList.files.length){ // more non-rendered packages ?
			await fetch(path+gl.packageList.files[gl.nextPackage++].name).then(response => {
				//console.log('got package', response.url.substring(response.url.length-5))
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

				gl.data.vertices[verticeindex++] = result[lineindex][0];
				gl.data.vertices[verticeindex++] = result[lineindex][1];
				gl.data.vertices[verticeindex++] = result[lineindex][2];
				
				gl.data.realColors[colorindex++] = result[lineindex][3];
				gl.data.realColors[colorindex++] = result[lineindex][4];
				gl.data.realColors[colorindex++] = result[lineindex][5];

				//gl.data.hashIds[lineindex] = pointTo64bit([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
				let hash = pointTo64bit([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
				if(hashtestobject[hash] === undefined){
					hashtestobject[hash] = Array();
					hashtestobject[hash].push(hash.toString(2).length)
					hashtestobject[hash].push(hash.toString(2))
				}
				hashtestobject[hash].push([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
				
				gl.data.indices[lineindex] = lineindex;
				gl.data.segmentColorIndices[lineindex] = result[lineindex][6];
				gl.data.length = lineindex;
			}
			gl.datalist.add(gl.data);
			
			if(testi){
				testi = false;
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
	if(Object.keys(gl.data.colorMap).length == 0){
		await fetch(path+'annotations.json').then(response => {
			return response.json();
		}).then( data =>{
			Object.keys(data).forEach(key => {
				gl.data.colorMap[key] = data[key].color;
				addAnnotationColorLI(key,data[key].name, data[key].color);
			});
			console.log(gl.data.colorMap)
			initSegmentColorsTexture(gl)
		}); 
	}
	function initSegmentColorsTexture(gl){
		gl.segmentIndexTexture = gl.createTexture();
		setSegmentColorsTexture(gl);
		gl.uniform1i(gl.getUniformLocation(gl.program, "segmentColorTexture"), 0);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		//void gl.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, GLintptr offset);
		//gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, segmentColors.length*Uint8Array.BYTES_PER_ELEMENT, gl.RGBA, gl.FLOAT, segmentColors);
		
	}
	function setSegmentColorsTexture(gl){
		segmentColors = Float32Array.from(gl.data.colorMap.flat());
		gl.useProgram(gl.program);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.segmentIndexTexture);
		// void gl.texImage2D(target, level, internalformat, width, height, border, format, type, ImageData source);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, 1,  segmentColors.length/3, 0, gl.RGB, gl.FLOAT, segmentColors);
	}
	function addAnnotationColorLI(id, name, color){
		var container = document.getElementById("segmenttiles");
		var newSegmentTile = document.createElement("li");
		newSegmentTile.innerText = id+" "+name;
		newSegmentTile.id = "annotationid_"+id;
		newSegmentTile.className = "segmenttile"
		newSegmentTile.style.backgroundColor = "rgb("+color[0]*255+","+color[1]*255+","+color[2]*255+")";
		var button = document.createElement("button");
		button.innerText = "annotate with";
		button.onclick = segmentButtonOnclick;
		newSegmentTile.appendChild(button);
		container.appendChild(newSegmentTile);
	}

	function segmentButtonOnclick(event){
		
		var color = gl.data.colorMap[event.target.parentElement.id.split("_")[1]];
		console.log(color);
		gl.changeColorTo = Float32Array.from(color)
	}
}

function changeSegment(event){
	if(!gl.cameramoving){
		p = pickPixel(event);
		p < 255 ? updateColorTexture(gl,p,gl.changeColorTo) : 0 ;
	}
}
function updateColorTexture(gl, segmentColorIndex, newColor){
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.segmentIndexTexture);
		//void gl.texSubImage2D(target, level, xoffset, yoffset          , width, height, format , type    , GLintptr offset);
		gl.texSubImage2D(gl.TEXTURE_2D, 0    , 0      , segmentColorIndex,  1   , 1     , gl.RGB , gl.FLOAT, newColor );
		gl.cameramoving = true;
		
}
function pickPixel(event) {
	var rect = event.target.getBoundingClientRect();
	var x = event.clientX - rect.left;
	var y = rect.bottom - event.clientY;
	var segmentColorIndex = new Uint8Array(1);
	
	gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
	gl.readPixels(x, y, 1, 1, gl.RED, gl.UNSIGNED_BYTE, segmentColorIndex);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);

	csscolor = segmentColorIndex < 255 ?  "rgb("+(gl.data.colorMap[segmentColorIndex][0]*255).toString()+", "
		+(gl.data.colorMap[segmentColorIndex][1]*255).toString()+", "
		+(gl.data.colorMap[segmentColorIndex][2]*255).toString()+")" : "rgb(0,0,0)";

	document.getElementById("sample").style.backgroundColor = csscolor

	
	document.getElementById("sample").innerHTML = segmentColorIndex;
	return segmentColorIndex;
}
function initPickingFrameBuffer(gl,canvas){
	
	const width = canvas.width; const height = canvas.height;
	// Create a texture to render to
	gl.pickingTexture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, gl.pickingTexture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	// define size and format of level 0
	const level = 0;
	const internalFormat = gl.R8;
	const border = 0;
	const format = gl.RED;
	const type = gl.UNSIGNED_BYTE;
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
	
	
}


/////////////////////////////////////////////////////// VERTEX BUFFERS /////////////////////////////////

function initVertexBuffers(gl) {
	gl.buffers.vao = gl.createVertexArray()
	gl.bindVertexArray(gl.buffers.vao);

	gl.buffers.vertices = gl.createBuffer();
	if (!initArrayBuffer(gl,gl.buffers.vertices, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.program)) {return -1}
	gl.buffers.realColors = gl.createBuffer();
	if (!initArrayBuffer(gl,gl.buffers.realColors, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_RealColor', gl.program)) {return -1}
	gl.buffers.segmentColorIndices = gl.createBuffer();
	if (!initArrayBuffer(gl, gl.buffers.segmentColorIndices, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT, 1, gl.FLOAT, 'a_TextureCoord', gl.program)) {return -1}
	
	gl.buffers.index = gl.createBuffer();
	if (!gl.buffers.index) return -1;
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gl.bufferPointLimit*Uint32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata

	return 0;

	function initArrayBuffer(gl, buffer, data, num, type, attribute, program) {
		// Create a buffer object
		if (!buffer) {
			console.log('Failed to create the buffer object');
			return false;
		}
		// Write data into the buffer object
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata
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
}
			/*
			var request = new XMLHttpRequest();
			request.onreadystatechange = async function () {
				if (request.readyState === 4 && request.status !== 404) {
					gl.downloadResult = parsePackageData(request.response, gl);
					if (gl.downloadResult < 1) {
						gl.downloadResult = null; gl.data = null;
						console.log(".txt file pdownload error.");
					}
					while(!toBufferData(gl.downloadResult, gl)){ setTimeout(() =>{}, 100)}
					
				}else if (request.status == 404){
					console.error("file doesnt exist");
				}
			}
			request.open('GET', , true);
			request.send();
			*/
/*
async function readTXTdocument(gl, path, i){
	
	if(Object.keys(gl.packageList).length === 0){
		await fetch('packageslist.json').then(response => {
			return response.json();
		}).then( data =>{
			gl.packageList = data;
		}); 
	}
	var request = new XMLHttpRequest();
	var file = path+i+".txt";
	request.onreadystatechange = function () {
		if (request.readyState === 4 && request.status !== 404) {
			gl.objDoc = new OBJDoc(file);	// used as readyflag for the tick()
			gl.objDoc.result = parsePackageData(request.response, gl);
			if (gl.objDoc.result.length < 1) {
				gl.objDoc = null; gl.data = null;
				console.log(".txt file parsing error.");
			}
			todata(gl.objDoc.result, gl);
			gl.modelReady = true;
			
		}else if (request.status == 404){
			console.error("file doesnt exist");
		}
	}
	request.open('GET', file, true);
	request.send();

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
	
}


function todata(result, gl){
	let verticeindex = gl.data.fill*3;
	let colorindex =  gl.data.fill*3;
	for (let lineindex = 0; lineindex < result.length; lineindex++) {
		gl.data.vertices[verticeindex++] = result[lineindex][0];
		gl.data.vertices[verticeindex++] = result[lineindex][1];
		gl.data.vertices[verticeindex++] = result[lineindex][2];
		
		gl.data.realColors[colorindex++] = 100/255;
		gl.data.realColors[colorindex++] = 0;
		gl.data.realColors[colorindex++] = 5/255;

		gl.data.indices[gl.data.fill] = gl.data.fill;
		gl.data.segmentColorIndices[gl.data.fill] = result[lineindex][6];
		gl.data.fill++;
	}
	function idToIntColor(id){
		return [((id>>16) & 0xFF),((id>>8) & 0xFF),(id & 0xFF)];
	}
	
	function idToNormalizedFloatColor(id){
		var color = idToIntColor(id);
		return [color[0]/0xFF,color[1]/0xFF,color[2]/0xFF];
	}

}
/*

	function generateColor(id){
		const color = (new KolorWheel([id*71,50,50])).getRgb();
		color.push(255);
		return color;
	}

	const stepSize = 2;
	const invStepSize = 1/stepSize;
	const offset = [0,0,0];
	const niveau = 0;
	function hashPointTo64bit(point){
		return 
			(BigInt((point[0] - offset[0]) * invStepSize) << 40) |
			(BigInt((point[1] - offset[1]) * invStepSize) << 20) |
			BigInt((point[2] - offset[2]) * invStepSize)

	}
function initSegmentColorIndex(gl, texturesize){
	gl.useProgram(gl.program);
	gl.segmentIndexTexture = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D,gl.segmentIndexTexture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1,  texturesize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	gl.uniform1i(gl.getUniformLocation(gl.program, "segmentColorTexture"), 0);
	//gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

}
 
function todata(result, gl){
	let verticeindex = (gl.data.fill-1)*3;
	let indicesindex = gl.data.fill-1;
	for (let lineindex = 0; lineindex < gl.numberofDataLines; lineindex++) {

		gl.data.indices[indicesindex++] = indicesindex+lineindex;
		const lineindexoffset = lineindex*gl.numberofLineWords;

		gl.data.vertices[verticeindex++] = result[lineindexoffset];
		gl.data.vertices[verticeindex++] = result[lineindexoffset+1];
		gl.data.vertices[verticeindex++] = result[lineindexoffset+2];

		//testing
		var color = idToNormalizedFloatColor(fileNumber++);
		gl.data.realColors[verticeindex++] = color[0];
		gl.data.realColors[verticeindex++] = color[1];
		gl.data.realColors[verticeindex++] = color[2];
		
		data.realColors[realcolorindex++] = result[lineindexoffset+3]/255;
		data.realColors[realcolorindex++] = result[lineindexoffset+4]/255;
		data.realColors[realcolorindex++] = result[lineindexoffset+5]/255;
		
		gl.data.fill++;
	}

	function idToIntColor(id){
		return [((id>>16) & 0xFF),((id>>8) & 0xFF),(id & 0xFF)];
	}
	
	function idToNormalizedFloatColor(id){
		var color = idToIntColor(id);
		return [color[0]/0xFF,color[1]/0xFF,color[2]/0xFF];
	}

	function generateColor(id){
		const color = (new KolorWheel([id*71,50,50])).getRgb();
		color.push(255);
		return color;
	}
	function initSegmentColorIndex(gl, texturesize){
		gl.useProgram(gl.program);
		gl.segmentIndexTexture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,groupIndexTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1,  texturesize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		gl.uniform1i(gl.getUniformLocation(gl.program, "segmentColorTexture"), 0);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

	}
	
	function addGroupColorsToTexture(gl, groupColorIdStart, groupColors){
		gl.activeTexture(gl.TEXTURE0);
		groupColor = Uint8Array.from(groupColors.flat());
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, groupColorIdStart, 1, groupColors.length, gl.RGBA, gl.UNSIGNED_BYTE, groupColors);
	}

	const stepSize = 2;
	const invStepSize = 1/stepSize;
	const offset = [0,0,0];
	const niveau = 0;
	function hashPointTo64bit(point){
		return 
			(BigInt((point[0] - offset[0]) * invStepSize) << 40) |
			(BigInt((point[1] - offset[1]) * invStepSize) << 20) |
			BigInt((point[2] - offset[2]) * invStepSize)

	}
	

} */



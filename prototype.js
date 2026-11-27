window.onload = function () {
    var canvas = document.getElementById("c");
    gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
    if (!gl) {
        console.log("no gl : " + gl)
    }
    if (!gl.getExtension('EXT_color_buffer_float')) {console.log('Warning: Unable to use extension EXT_color_buffer_float');}
	gl.canvas = canvas;
	gl.enable(gl.POLYGON_OFFSET_FILL);
	gl.polygonOffset(1.0, 1.0); 
	
	fps = new FPS(window,document);
	
	gl.buffers = {};
	gl.bufferPointLimit = 100000;
	gl.downloadResult = null;	
	gl.downloading = false;
	gl.cameramoving = false;
	gl.data = {};
	
	gl.data.downloadBufferPointLimit = 5*gl.bufferPointLimit;
	gl.data.indices = new Uint32Array(gl.bufferPointLimit);
	gl.data.vertices = new Float32Array(gl.bufferPointLimit*3);
	//gl.data.realColors = new Float32Array(gl.bufferPointLimit*3);
	gl.data.segmentIndices = new Uint32Array(gl.bufferPointLimit);
	//gl.data.hashIds = new BigInt64Array(gl.bufferPointLimit);

	gl.data.singlePointLimit = 500;
	gl.data.singlePointVertices = new Float32Array(gl.data.singlePointLimit*3); 
	gl.data.singlePointColorIndices = new Uint16Array(gl.data.singlePointLimit);
	gl.data.singlePointIndices = new Int16Array(gl.data.singlePointLimit);
	gl.data.singlePointNext = 1;
	gl.data.singlePointCoordToIndex = new Map();
	
	gl.data.annotationColors = Array();				// Array index = Annotation index
	gl.data.segmentToAnnotationMapping = Array();	//Array index = segmentindex, Array value = Annotation index
	
	gl.chosenAnnotationIndex = null;
	
	gl.packageList = {};
	gl.datalist = new List();
	gl.bufferempty = true;
	gl.lastdrawingsize = 0;
	gl.nextPackage = 0;
	
	gl.hash = {};
	gl.hash.stepSize = [];
	gl.hash.invStepSize = [];
	gl.hash.offset = [];
	
	gl.niveau = 2;
	gl.alphaComponent = {};
	gl.alphaComponent.niveaubits = 0x3C000000;			// 4 bit
	gl.alphaComponent.pointpackageindexbits = 0x3FFFC00;// 16 bit
	gl.alphaComponent.segmentidbits = 0x3FF ;//10 bit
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
			let data = gl.datalist.pop();
			if(data !== null){
				gl.bufferempty = false;
				setBuffers(gl, data);
				drawCloudData(gl,data.length);
			}
		}
		if(gl.cameramoving){
			gl.nextPackage = 0;
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
			//gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.clearBufferiv(gl.COLOR, 0, [0, 0, 0, 0]); 	// skal bruges i stedet for gl.clear() når det er en INT tekstur
			//gl.clearBufferfv(gl.DEPTH, 0, [1000000000000]);	// depthbuffer skal også clears 
			gl.clear(gl.DEPTH_BUFFER_BIT);	
			gl.bindFramebuffer(gl.FRAMEBUFFER, gl.progressive_FrameBuffer);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);	

			drawCloudData(gl,gl.lastdrawingsize);
			gl.cameramoving = false;

///TESTING////{printtest = true;samples = 500;hashMap = new Map();step = Math.floor( Math.random()*1000);counter = 0;}

		}else /*if(gl.datalist.datasize > 0) */{
			//console.log('business as usual')
	
			const data = gl.datalist.pop();
			if(data !== null){					
				setBuffers(gl);
				drawCloudData(gl,data?.length);
			}else{
				drawCanvas(gl);
			}
			
		} 
		function setBuffers(gl){
			gl.bindVertexArray(gl.buffers.progressiveVAO);
			
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.vertices);
			gl.bufferData(gl.ARRAY_BUFFER, gl.data.vertices,gl.STATIC_DRAW );
			
			//gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.realColors);
			//gl.bufferData(gl.ARRAY_BUFFER, gl.data.realColors,gl.STATIC_DRAW );
					
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.segmentColorIndices);
			gl.bufferData(gl.ARRAY_BUFFER, gl.data.segmentIndices,gl.STATIC_DRAW);

			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
			gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gl.data.indices,gl.STATIC_DRAW);
			gl.bindVertexArray(null);

		}	
		function drawCloudData(gl, to){
			
			
			gl.lastdrawingsize = to ? to: 0;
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
			drawCanvas(gl);
			
			
		}
		function drawCanvas(gl){
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.useProgram(gl.canvas_program);
			gl.bindVertexArray(gl.buffers.canvasVAO);
			gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
			gl.drawElements(gl.TRIANGLE_STRIP, 4, gl.UNSIGNED_BYTE, 0);
			
			gl.useProgram(gl.singles_program);
			gl.bindVertexArray(gl.buffers.singlesVAO);
			gl.uniformMatrix4fv(gl.sV, false, flatten(gl.Vvalues));
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlePointIndices);
			gl.drawElements(gl.POINTS, gl.data.singlePointNext, gl.UNSIGNED_SHORT, 0);
		}
	}

	//////////////////////////////////////////////////// INDLÆSNING//////////////////////////////////////////

	/*const hashtestobject = Object();
	var tests = 0;
	var once = false;*/
	

	async function download(gl, path){
		gl.downloading = true;
		if(Object.keys(gl.packageList).length === 0){
			await fetch('model/distribute/packageslist.json').then(response => {
				return response.json();
			}, error => {
				console.error('error fetching packageslist.json: ',error)
			}).then( data =>{
				
				gl.packageList = data;
				/////////TESTING//
				hashParameters(data);
				console.log(gl.hash,gl.packageList);
			}); 
		}
		if(gl.nextPackage < gl.packageList.files?.length){ // more non-rendered packages ?
			await fetch(path+gl.packageList.files[gl.nextPackage++].name).then(response => {
				return response.text();
			}, error => {
				gl.downloadResult = null; gl.data = null;
				console.error('error fetching text file: ',error)
			}).then( text => {
				/////////TESTING//if(gl.nextPackage == 1){testTimer = performance.now();}
				gl.downloadResult = parsePackageData(text, gl);
				toBufferData(gl.downloadResult, gl);
				
				/////////TESTING//if(gl.nextPackage == gl.packageList.files?.length){testTimer = performance.now() - testTimer; console.log(testTimer);}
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
			while( gl.data.downloadBufferPointLimit - gl.datalist.datasize < result.length){ // er der plads til den nye data?
				setTimeout(()=>{}, 1000)
			}	
				
			let verticeindex = 0
			let colorindex =  0
			for (let lineindex = 0; lineindex < result.length; lineindex++) {

				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][0]).toPrecision(4);
				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][1]).toPrecision(4);
				gl.data.vertices[verticeindex++] = parseFloat(result[lineindex][2]).toPrecision(4);
				
				gl.data.indices[lineindex] = lineindex;

				let niveau = (gl.niveau << (10+16)) & gl.alphaComponent.niveaubits // 4 bit
				let pointpackageindex =  (result[lineindex][7] << 10) & gl.alphaComponent.pointpackageindexbits ;// 16 bit
				let segmentid= result[lineindex][6] & gl.alphaComponent.segmentidbits ;//10 bit

				gl.data.segmentIndices[lineindex] = niveau | pointpackageindex | segmentid;
				
				gl.data.length = lineindex;	// streaming liste node længde

				//gl.data.realColors[colorindex++] = result[lineindex][3];
				//gl.data.realColors[colorindex++] = result[lineindex][4];
				//gl.data.realColors[colorindex++] = result[lineindex][5];

				/*if(tests < 10) {
					tests++;
					let hash = pointTo64bit([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
					
					if(hashtestobject[hash] === undefined){
						hashtestobject[hash] = Array();
						hashtestobject[hash].push(hash.toString(2).length)
						hashtestobject[hash].push(hash.toString(2).padStart(64,'0'))
					}
					hashtestobject[hash].push([result[lineindex][0],result[lineindex][1],result[lineindex][2]])
					if(tests == 9){
						//console.log(hashtestobject) ;
					}
				}*/
				
				//////TESTING/////const key = ""+gl.data.vertices[verticeindex-2]+""+gl.data.vertices[verticeindex-1]+""+gl.data.vertices[verticeindex];if(printtest){if(counter % step === 0){hashMap.set(key, lineindex);--samples;}if( samples < 1){printtest = false;}counter++;}else{hashMap.get(key);}
			}
			gl.datalist.add(gl.data);
		}
/* 		function pointTo64bit(point){

			if(!once){
				once = true;
				console.log("point[0] ",point[0],"gl.hash.offset[0] ",gl.hash.offset[0],"gl.hash.invStepSize[0] ",gl.hash.invStepSize[0])
				console.log("point[0] - gl.hash.offset[0] :" , point[0] - gl.hash.offset[0]);
				console.log("Math.floor((point[0] - gl.hash.offset[0]) :" , Math.floor(point[0] - gl.hash.offset[0]));
				console.log("Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] :" , Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0]));
				console.log(" (Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] ) >>>0 ).toString(2) :" ,  (Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] ) >>>0 ).toString(2));
				console.log("padded: ",(Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] ) >>>0 ).toString(2).substring((Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] ) >>>0 ).length-20).padStart(20,'0'));
			} 
										// get bitwise 2 compliment representation
			let x = (Math.floor((point[0] - gl.hash.offset[0]) * gl.hash.invStepSize[0] ) >>>0 ).toString(2)
			// truncate into bit number of 20 ciphers
			x = x.substring(x.length-20).padStart(20,'0')

			let y = (Math.floor((point[1] - gl.hash.offset[1]) * gl.hash.invStepSize[1]   ) >>>0 ).toString(2)
			y = y.substring(y.length-20).padStart(20,'0')
			let z = (Math.floor((point[2] - gl.hash.offset[2]) * gl.hash.invStepSize[2]   ) >>>0 ).toString(2)
			z = z.substring(z.length-20).padStart(20,'0')
			return BigInt.asUintN(64,BigInt('0b'+x+y+z));
*/
			/**
			(UInt64)((point.X - offset.X ) * InvStepSize [level]) << 40 & 0xFFFFF0000000000 |
			(UInt64)((point.Y - offset.Y ) * InvStepSize [level]) << 20 & 0xFFFFF00000 |
			(UInt64)((point.Z - offset.Z ) * InvStepSize [level]) & 0xFFFFF

			
		}*/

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
			gl.data.segmentToAnnotationMapping[key] = parseInt(key);
			names[key] =  data[key].name;
			gl.AnnotationsSidebar.addElement(key, data[key].name, [...data[key].color]);
		});
		gl.history = new History(gl ,gl.data.segmentToAnnotationMapping, names);
		
		setSegmentToAnnotionTextureData(gl, gl.data.segmentToAnnotationMapping);
		setAnnotationColorsTextureData(gl,gl.data.annotationColors);
		gl.cameramoving = false;
		gl.downloading = false;
	}); 

	function setAnnotationColorsTextureData(gl, annotationColors){
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.annotationColorsTexture);
		
		segmentColors = Float32Array.from(annotationColors.flat());
		// void gl.texImage2D(target, level, internalformat, width, height, border, format, type, ImageData source);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, 1,  segmentColors.length/3, 0, gl.RGB, gl.FLOAT, segmentColors);
		
	}
}
	////////////// brugt af canvas.onclick i navigation.js
function handleSegmentToAnnotionChange(gl,clickedSegmentIndex){
	const priorAnnotationIndex = gl.data.segmentToAnnotationMapping[clickedSegmentIndex];
	updateSegmentToAnnotionTextureData(gl,clickedSegmentIndex,gl.chosenAnnotationIndex)
	gl.history.doSegmentsChange(clickedSegmentIndex, priorAnnotationIndex,gl.chosenAnnotationIndex);

}
function setSegmentToAnnotionTextureData(gl, data){
	gl.data.segmentToAnnotationMapping = Uint32Array.from(data);
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D,gl.segmentsToAnnotationsTexture);
	annotations = Uint32Array.from(gl.data.segmentToAnnotationMapping);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32UI , 1, annotations.length, 0, gl.RED_INTEGER, gl.UNSIGNED_INT, annotations);
	gl.cameramoving = true;
}

function updateSegmentToAnnotionTextureData(gl,clickedSegmentIndex, annotationIndex){
	gl.data.segmentToAnnotationMapping[clickedSegmentIndex] = annotationIndex;
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D,gl.segmentsToAnnotationsTexture);
	annotations = Uint32Array.from(gl.data.segmentToAnnotationMapping);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32UI , 1, annotations.length, 0, gl.RED_INTEGER, gl.UNSIGNED_INT, annotations);
	gl.cameramoving = true;

}

function handleSinglePointChange(pixel){
	const key = ''+pixel[0]+''+pixel[1]+''+pixel[2];
	const niveau = pixel[3] & gl.alphaComponent.niveaubits;
	const punktpakkeindex = parseInt(pixel[3]) & gl.alphaComponent.pointpackageindexbits ;
	const clickedSegmentIndex = parseInt(pixel[3]) & gl.alphaComponent.segmentidbits;
	const clickedAnnotationIndex = gl.data.segmentToAnnotationMapping[clickedSegmentIndex];
				
	var singlesIndex;
	var priorColorIndex;
	const mappedPriorSinglesIndex = gl.data.singlePointCoordToIndex.get(key);
	if(mappedPriorSinglesIndex){ // er dette single punkt allerede i bufferen?
		
		singlesIndex = mappedPriorSinglesIndex;
		priorColorIndex = gl.data.singlePointColorIndices[singlesIndex];
		updatePointInSinglesBufferData(gl, singlesIndex, gl.chosenAnnotationIndex, clickedSegmentIndex )
	} else if(gl.chosenAnnotationIndex !== clickedSegmentIndex){
		singlesIndex = gl.data.singlePointNext;
		priorColorIndex = clickedAnnotationIndex;
		addPointToSinglesBufferData(gl, pixel);
	}
	
	gl.history.doSinglesChange(singlesIndex, priorColorIndex ,gl.chosenAnnotationIndex, clickedAnnotationIndex, niveau, punktpakkeindex)

}
function addPointToSinglesBufferData(gl, newPoint){
	gl.bindVertexArray(gl.buffers.singlesVAO);
	const key = ''+newPoint[0]+''+newPoint[1]+''+newPoint[2];

	gl.data.singlePointVertices[(gl.data.singlePointNext*3)] = newPoint[0];
	gl.data.singlePointVertices[(gl.data.singlePointNext*3)+1] = newPoint[1];
	gl.data.singlePointVertices[(gl.data.singlePointNext*3)+2] = newPoint[2];
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointVertices);
	gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointVertices, gl.STATIC_DRAW);

	gl.data.singlePointColorIndices[gl.data.singlePointNext] = gl.chosenAnnotationIndex;
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointColorIndices);
	gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointColorIndices, gl.STATIC_DRAW);

	gl.data.singlePointIndices[gl.data.singlePointNext] = gl.data.singlePointNext;
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlePointIndices);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gl.data.singlePointIndices, gl.STATIC_DRAW);

	gl.data.singlePointCoordToIndex.set(key, gl.data.singlePointNext);
	console.log("addPointToSinglesBufferData",gl.data.singlePointCoordToIndex);
	gl.data.singlePointNext++;
	gl.bindVertexArray(null);
}
function updatePointInSinglesBufferData(gl, pointID, newAnnotationColorID, originalAnnotationColorID){
	gl.bindVertexArray(gl.buffers.singlesVAO);
	gl.data.singlePointColorIndices[pointID] = newAnnotationColorID;
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointColorIndices);
	gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointColorIndices, gl.STATIC_DRAW);
	gl.data.singlePointIndices[pointID] = pointID;
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlePointIndices);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gl.data.singlePointIndices, gl.STATIC_DRAW);
	
	
	//const key = ''+gl.data.singlePointVertices[(pointID)*3]+''+gl.data.singlePointVertices[(pointID)*3+1]+''+gl.data.singlePointVertices[(pointID)*3+2];
	//gl.data.singlePointCoordToIndex.set(key, pointID);
	if(originalAnnotationColorID === newAnnotationColorID){
		//TODO udvid med korrekt opdatering af singles buffer
		gl.data.singlePointIndices[pointID] = -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlePointIndices);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gl.data.singlePointIndices, gl.STATIC_DRAW);
		//const key = ''+gl.data.singlePointVertices[(pointID)*3]+''+gl.data.singlePointVertices[(pointID)*3+1]+''+gl.data.singlePointVertices[(pointID)*3+2];
		//gl.data.singlePointCoordToIndex.delete(key);

	}
	console.log("updatePointInSinglesBufferData",gl.data.singlePointCoordToIndex);
	
	gl.bindVertexArray(null);
}

//////////////////////////////////////////////////////////////////////////// PICKING

function pickPixel(event) {
	var rect = event.target.getBoundingClientRect();
	var x = Math.floor((event.clientX - rect.left) * gl.canvas.width / rect.width);
	var y = Math.floor((rect.bottom - event.clientY) * gl.canvas.height / rect.height);
	var texel = new Int32Array(4);
	
	gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
	gl.readPixels(x, y, 1, 1, gl.RGBA_INTEGER, gl.INT, texel);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);

	texel = [texel[0]/1000, texel[1]/1000,texel[2]/1000, texel[3]];

	if(gl?.data?.annotationColors.length > 0){ // are they even loaded ?
		updateGUI(texel);
	}
	updatePointMarker(texel);
	
	return texel;

	function updatePointMarker(newPosition){
		if( newPosition[0] === 0 && newPosition[1] === 0 && newPosition[2] === 0){newPosition[0] = 60000; newPosition[1] = 60000;newPosition[2] = 60000;}
		gl.useProgram(gl.singles_program);
		gl.bindVertexArray(gl.buffers.singlesVAO);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointVertices);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, Float32Array.from( [newPosition[0],newPosition[1],newPosition[2]]), 0);
		gl.bindVertexArray(null);
	}

	function updateGUI(texel){
		var segmentIndex = texel[3]  & gl.alphaComponent.segmentidbits ;
		if(texel[3] != 0){
			exstractDataFromBits(texel[3])

		 	console.log(toSHUSHhash(texel).toString(2),"\n------------------------------------------------");
		}
		var csscolor = "rgb("+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[segmentIndex]][0]*255).toString()+", "
			+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[segmentIndex]][1]*255).toString()+", "
			+(gl.data.annotationColors[gl.data.segmentToAnnotationMapping[segmentIndex]][2]*255).toString()+")" ;
		document.getElementById("sample").style.backgroundColor = csscolor;
		document.getElementById("sampledata").innerHTML = ""+texel[0]+" , "+texel[1]+" , "+texel[2]+" , "+segmentIndex+" = "+segmentIndex.toString(2)+
		"<br>"+texel[3].toString(2);
	
	}
}


function exstractDataFromBits(bits){
	let niveau = (bits & gl.alphaComponent.niveaubits ) >> (10+16)  					//  4 bit
	let pointpackageindex =  (bits & gl.alphaComponent.pointpackageindexbits)  >> 10;	// 16 bit
	let segmentid = bits & gl.alphaComponent.segmentidbits ;							// 10 bit
	console.log(niveau , pointpackageindex , segmentid);
	return [niveau ,pointpackageindex , segmentid];
}


function hashParameters(packagelist){
	let min = packagelist.min[0];
	let max = packagelist.max[0];
	for (let i = 0; i < 3; i++) {
		min = min > packagelist.min[i] ? packagelist.min[i] : min;
		max = max < packagelist.max[i] ? packagelist.max[i] : max;
		gl.hash.offset[i] = packagelist.min[i];
	}
	gl.hash.stepSize[0] = (max - min);
	gl.hash.invStepSize[0] = 1.0/gl.hash.stepSize[0];

	gl.hash.stepSize[1] = gl.hash.stepSize[0]/2;
	gl.hash.invStepSize[1] = 1.0/gl.hash.stepSize[1];

	gl.hash.stepSize[2] = gl.hash.stepSize[1]/2;
	gl.hash.invStepSize[2] = 1.0/gl.hash.stepSize[2];
}

function toSHUSHhash(point){
	point = Float32Array.of(...point);
	let x =point[0] - gl.hash.offset[0];
	x = x * gl.hash.invStepSize[gl.niveau];
	//x = x >>> 0;
	x = Math.floor(x);
	x = x.toString(2);

	// truncate into bit number of 20 ciphers
	x = x.substring(x.length-20).padStart(20,'0')

	let y = (Math.floor((point[1] - gl.hash.offset[1]) * gl.hash.invStepSize[gl.niveau]  ) ).toString(2)
	y = y.substring(y.length-20).padStart(20,'0');

	let z = (Math.floor((point[2] - gl.hash.offset[2]) * gl.hash.invStepSize[gl.niveau]  ) ).toString(2)
	z = z.substring(z.length-20).padStart(20,'0');

	console.log(x+" "+y+" "+z);
	//return BigInt('0b'+x+y+z);
	return BigInt.asUintN(64,BigInt('0b'+"0000"+x+y+z));

	/**
			(UInt64)((point.X - offset.X ) * InvStepSize [level]) << 40 & 0xFFFFF0000000000 |
			(UInt64)((point.Y - offset.Y ) * InvStepSize [level]) << 20 & 0xFFFFF00000 |
			(UInt64)((point.Z - offset.Z ) * InvStepSize [level]) & 0xFFFFF		
	*/
}


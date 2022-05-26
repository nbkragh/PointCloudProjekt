

class List {
	constructor(){
		this.head = null;
		this.datasize = 0;
	}
	add(data) {
		var node = new Node(data);
		var current;
		if(this.head == null){
			this.head = node;
		}else{
			current = this.head;
			while (current.next) {
				current = current.next;
			}
			current.next = node;
		}
		this.datasize += node.size;
	}
	pop(){
		if(this.head == null){
			return null;
		}
		var r = this.head;
		
		if (this.head.next !== null){
			this.head = this.head.next;
			this.datasize -= this.head.size;
		}else{
			this.head = null;
			this.datasize = 0;
		}
		
		return r.data;

	}
}
class Node{
	constructor(data){
		this.data = data;
		this.size = data.length;
		this.next = null;
	}		
}

class History{
	constructor(gl, OriginalSegmentToAnnotation,annotationNames){
		this.gl = gl;
		this.OriginalSegmentToAnnotation = OriginalSegmentToAnnotation;
		this.changeStack = Array();
		this.annotationNames = annotationNames;
		this.changeSum = new Map();
		this.changeStackHead = 0;
	}
	doSegmentsChange(segmentIndex, from, to){
		//console.log("this.changeStackHead ",this.changeStackHead, "this.changeStack.length ",this.changeStack.length)
		if(this.changeStackHead < this.changeStack.length){
			
			this.changeStack = this.changeStack.slice(0,this.changeStackHead)
		}
		//console.log("doSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		this.changeStack.push({type: "segments", 'id': segmentIndex, 'from': from, 'to' : to});
		
		this.updateChanges();
	}
	doSinglesChange(singlesIndex, from , to, original, niveau, punktpakkeindex){
		if(this.changeStackHead < this.changeStack.length){
			//console.log("this.segmentsHead < this.segmentsStack.length - 1",...this.segmentsStack)
			this.changeStack = this.changeStack.slice(0,this.changeStackHead)
		}
		this.changeStack.push({type: "single", 'id': singlesIndex, 'from': from, 'to' : to, 'original': original, 'niveau': niveau, 'pakkeid' : punktpakkeindex});
		this.updateChanges();
	}

	updateChanges(){
		this.updateChangesSum(this.changeStack[this.changeStackHead]);
		this.changeStackHead++;
		console.log("history.updateChanges:", ...this.changeStack);
	}

	undoChange(){
		//console.log("undoSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		
		var lastchange = null;
		if(this.changeStackHead > 0){
			--this.changeStackHead;
			lastchange = this.changeStack[this.changeStackHead];
			this.removeFromChangeSum(lastchange);
			var priorchange = undefined;
			for(let i = 0 ; i < this.changeStackHead; i++){
				if(this.changeStack[i].id === lastchange.id){
					priorchange = this.changeStack[i];
				}
			}
			if(priorchange !== undefined){
				this.updateChangesSum(priorchange);
			}
		}

		this.sumOfSegmentChanges();
		return lastchange;
		
	}
	removeFromChangeSum(change){
		var x = gl.data.singlePointVertices[change.id];
		var y = gl.data.singlePointVertices[change.id+1]; 
		var z = gl.data.singlePointVertices[change.id+2];

		this.changeSum.delete('single:'+x+y+z, change);
	}
	updateChangesSum(change){
		var x = gl.data.singlePointVertices[change.id];
		var y = gl.data.singlePointVertices[change.id+1]; 
		var z = gl.data.singlePointVertices[change.id+2];

		this.changeSum.set('single:'+x+y+z, change);
		this.sumOfSegmentChanges();
	}
	sumOfSegmentChanges(){
		var changestring = "report:\n";
		this.changeSum.forEach(change => {
			if (change.type === "segments" && this.OriginalSegmentToAnnotation[change.id] !== change.to ){
				changestring += "Segment "+this.annotationNames[change.id]+" id:"+change.id+" skifter annotation";
				changestring += " til "+ this.annotationNames[change.to]+" id:"+change.to+"\n";
			}else if(change.type == "single" && change.to !== change.original){
				changestring += "punkt id:"+change.id+" skifter annotation fra";
				changestring += " "+this.annotationNames[change.from]+" id:"+change.from;
				changestring += " til "+this.annotationNames[change.to]+" id:"+change.to+"\n";
			}
		});
		console.log(changestring)
	}
}

class AnnotationsSidebar{
	constructor(gl){
		this.gl = gl;
		this.annotationlist = [];
		this.container = document.getElementById("annotationtiles");
	}

	addElement(id, name, color){
		const newAnnotationElement = new AnnotationElement(id,name,color)
		this.annotationlist.push(newAnnotationElement)
		var newHTMLElement = document.createElement("li");
		newHTMLElement.innerText = id+" "+name;
		newHTMLElement.id = "annotationid_"+id;
		newHTMLElement.className = "annotationelement"
		newHTMLElement.style.backgroundColor = "rgb("+color[0]*255+","+color[1]*255+","+color[2]*255+")";
		
		var button = document.createElement("button");
		button.innerText = "annotate with";
		button.onclick = elementButtonOnclick;
		newHTMLElement.appendChild(button);
		
		this.container.appendChild(newHTMLElement);

		function elementButtonOnclick(event){
			//console.log(newAnnotationElement.id,event.target.parentElement)
			document.getElementsByClassName('chosen')[0]?.classList.remove('chosen');
			event.target.parentElement.classList.add("chosen");
			gl.chosenAnnotationIndex = parseInt(newAnnotationElement.id);
		}
	}
}

class AnnotationElement{
	constructor(id, name, color){
		this.id = id;
		this.name = name;
		this.color = color;
	}
}


class FPS{
	constructor(window, document){
		this.NOW = performance.now();
		this.LASTNOW = this.NOW+0;

		this.frames = 0;
		this.fps = document.getElementById("fps");
		window.setInterval(() =>{
			this.NOW = performance.now();
			this.fps.innerText ="fps  "+( 1000*this.frames/(this.NOW - this.LASTNOW) ).toFixed(1);
			this.LASTNOW = this.NOW;
			this.frames = 0;
		}, 200);
	}
}
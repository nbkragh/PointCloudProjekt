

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
	constructor(OriginalSegmentToAnnotation,annotationNames, OriginalSingles){
		this.SegmentToAnnotationStack = Array([...OriginalSegmentToAnnotation]);
		this.annotationNames = annotationNames;
		this.sumOfSegmentsChanges ;
		this.segmentToAnnotationHead = this.SegmentToAnnotationStack.length - 1;

		this.singlesStack = Array(OriginalSingles);
	}
	doSegmentsChange(newSTA){
		if(this.segmentToAnnotationHead < this.SegmentToAnnotationStack.length - 1){
			//console.log("this.segmentsHead < this.segmentsStack.length - 1",...this.segmentsStack)
			this.SegmentToAnnotationStack = this.SegmentToAnnotationStack.slice(0,this.segmentToAnnotationHead+1)
		}
		//console.log("doSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		this.SegmentToAnnotationStack.push([...newSTA]);
		
		this.segmentToAnnotationHead++;
		this.updateSumOfSegmentChanges(this.SegmentToAnnotationStack[this.segmentToAnnotationHead]);
		this.sumOfSegmentChanges()
		//console.log("doSegmentsChange after",this.segmentsHead,...this.segmentsStack )
	}
	typeOfLastchange(){
		this.SegmentToAnnotationStack[this.segmentToAnnotationHead]
	}
	undoSegmentsChange(){
		//console.log("undoSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		this.segmentToAnnotationHead > 0 ? --this.segmentToAnnotationHead : this.segmentToAnnotationHead = 0;
		this.updateSumOfSegmentChanges(this.SegmentToAnnotationStack[this.segmentToAnnotationHead]);
		//console.log("undoSegmentsChange after",this.segmentsHead,...this.segmentsStack )
		this.sumOfSegmentChanges()
		return [...this.SegmentToAnnotationStack[this.segmentToAnnotationHead]]
	}

	updateSumOfSegmentChanges(segments){
		this.sumOfSegmentsChanges = Array();
		for (let i = 0; i < this.SegmentToAnnotationStack[0].length; i++) {
			if(segments[i] !== this.SegmentToAnnotationStack[0][i] ){
				this.sumOfSegmentsChanges[i] = "Segment "+this.SegmentToAnnotationStack[0][i]+" changed to "+this.annotationNames[segments[i]];
			}
		}
	}
	sumOfSegmentChanges(){
		var changestring = "";
		this.sumOfSegmentsChanges.forEach(change => {
			if (change){
				changestring += change+"\n";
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
			//var annotationID = event.target.parentElement.id.split("_")[1];
			//var annotationID = 
			gl.chosenAnnotationIndex = newAnnotationElement.id;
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
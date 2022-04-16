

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
	constructor(segmentColors, segmentNames, singles){
		this.segmentsStack = Array([...segmentColors]);
		this.segmentNames = segmentNames;
		this.sumOfSegmentsChanges ;
		this.segmentsHead = this.segmentsStack.length - 1;

		this.singlesStack = Array(singles);
	}
	doSegmentsChange(segments){
		if(this.segmentsHead < this.segmentsStack.length - 1){
			//console.log("this.segmentsHead < this.segmentsStack.length - 1",...this.segmentsStack)
			this.segmentsStack = this.segmentsStack.slice(0,this.segmentsHead+1)
		}
		//console.log("doSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		this.segmentsStack.push([...segments]);
		
		this.segmentsHead++;
		this.updateSumOfSegmentChanges(this.segmentsStack[this.segmentsHead]);
		this.sumOfSegmentChanges()
		//console.log("doSegmentsChange after",this.segmentsHead,...this.segmentsStack )
	}
	undoSegmentsChange(){
		//console.log("undoSegmentsChange before",this.segmentsHead,...this.segmentsStack )
		this.segmentsHead > 0 ? --this.segmentsHead : this.segmentsHead = 0;
		this.updateSumOfSegmentChanges(this.segmentsStack[this.segmentsHead]);
		//console.log("undoSegmentsChange after",this.segmentsHead,...this.segmentsStack )
		this.sumOfSegmentChanges()
		return [...this.segmentsStack[this.segmentsHead]]
	}

	updateSumOfSegmentChanges(segments){
		this.sumOfSegmentsChanges = Array();
		for (let i = 0; i < this.segmentsStack[0].length; i++) {
			if(segments[i] !== this.segmentsStack[0][i] ){
				this.sumOfSegmentsChanges[i] = "segmentid:"+i+" annotated to "+this.segmentNames[i];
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
// Binary min-heap of nodes by priority, on typed arrays.
export class Heap {
  key = new Float64Array(1024);
  node = new Int32Array(1024);
  size = 0;
  push(key: number, node: number) {
    if (this.size === this.key.length) {
      const k = new Float64Array(2 * this.size),
        v = new Int32Array(2 * this.size);
      k.set(this.key);
      v.set(this.node);
      [this.key, this.node] = [k, v];
    }
    let i = this.size++;
    for (let up = (i - 1) >> 1; i > 0 && this.key[up] > key; up = (i - 1) >> 1) {
      this.key[i] = this.key[up];
      this.node[i] = this.node[up];
      i = up;
    }
    this.key[i] = key;
    this.node[i] = node;
  }
  pop() {
    const top = this.node[0],
      key = this.key[--this.size],
      node = this.node[this.size];
    let i = 0;
    for (let c = 1; c < this.size; c = 2 * i + 1) {
      if (c + 1 < this.size && this.key[c + 1] < this.key[c]) c++;
      if (this.key[c] >= key) break;
      this.key[i] = this.key[c];
      this.node[i] = this.node[c];
      i = c;
    }
    this.key[i] = key;
    this.node[i] = node;
    return top;
  }
}

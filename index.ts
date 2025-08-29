type Node<TEdgeName extends string | number = string> = {
  x: number;
  y: number;
  z: number;
  edges: {
    [key in TEdgeName]?: Node<TEdgeName>;
  };
};

interface IWorld<TEdgeName extends string | number = string> {
  at(x: number, z: number): Node<TEdgeName> | undefined;
  bounds: Readonly<{ width: number; depth: number; height: number }>;
}

type World = IWorld<"left" | "forward" | "right" | "backward">;
type WorldNode = World extends IWorld<infer T> ? Node<T> : never;

type WorldOptions = {
  x?: number;
  y?: number;
  z?: number;
  width: number;
  depth: number;
  height?: number;
};
type WorldBounds = {
  width: number;
  depth: number;
  height: number;
};
/**
   Get a random integer between min and max, inclusive for both
 */
function randInt(min: number, max: number): number {
  max += 1;
  console.assert(Number.isSafeInteger(min));
  console.assert(Number.isSafeInteger(max));
  return Math.floor(Math.random() * (max - min) + min);
}
function clamp(val: number, min: number, max: number): number {
  return Math.max(Math.min(val, max), min);
}

function addEdges(node: WorldNode, world: World, bounds: WorldBounds) {
  if (node.x > 0) {
    let left = world.at(node.x - 1, node.z);
    if (!left) {
      let heightOffset = randInt(-2, 2);
      heightOffset = heightOffset == -2 ? -1 : heightOffset == 2 ? 1 : 0;
      left = {
        x: node.x - 1,
        z: node.z,
        y: clamp(node.y + heightOffset, 0, bounds.height),
        edges: {},
      };
    }
    if (!node.edges.left) {
      node.edges.left = left;
    }
    node.edges.left.edges.right = node;
  }
  if (node.x < bounds.width - 1) {
    let right = world.at(node.x + 1, node.z);
    if (!right) {
      let heightOffset = randInt(-2, 2);
      heightOffset = heightOffset == -2 ? -1 : heightOffset == 2 ? 1 : 0;
      right = {
        x: node.x + 1,
        z: node.z,
        y: clamp(node.y + heightOffset, 0, bounds.height),
        edges: {},
      };
    }
    if (!node.edges.right) {
      node.edges.right = right;
    }
    node.edges.right.edges.left = node;
  }
  if (node.z > 0) {
    let forward = world.at(node.x, node.z - 1);
    if (!forward) {
      let heightOffset = randInt(-2, 2);
      heightOffset = heightOffset == -2 ? -1 : heightOffset == 2 ? 1 : 0;
      forward = {
        x: node.x,
        z: node.z - 1,
        y: clamp(node.y + heightOffset, 0, bounds.height),
        edges: {},
      };
    }
    if (!node.edges.forward) {
      node.edges.forward = forward;
    }
    node.edges.forward.edges.backward = node;
  }
  if (node.z < bounds.depth - 1) {
    let backward = world.at(node.x, node.z + 1);
    if (!backward) {
      let heightOffset = randInt(-2, 2);
      heightOffset = heightOffset == -2 ? -1 : heightOffset == 2 ? 1 : 0;
      backward = {
        x: node.x,
        z: node.z + 1,
        y: clamp(node.y + heightOffset, 0, bounds.height),
        edges: {},
      };
    }
    if (!node.edges.backward) {
      node.edges.backward = backward;
    }
    node.edges.backward.edges.forward = node;
  }

  return node.edges;
}

class ShiftableSet<T extends {}> extends Set<NonNullable<T>> {
  first(): { found: true; value: T } | { found: false } {
    if (this.size > 0) {
      return { found: true, value: this.values().next().value! };
    }
    return { found: false };
  }
  shift(): T | undefined {
    const maybeFirst = this.first();
    if (!maybeFirst.found) return undefined;
    const first = maybeFirst.value;
    console.assert(this.delete(first));
    return first;
  }
}
const s = Math.random() < 0.2 ? undefined : new ShiftableSet();
s.add(2);

function createWorldV1(opt: WorldOptions) {
  let nodes_count = 0;
  let lookup_done = false;
  const plane_size = opt.width * opt.depth;
  console.log(
    `Desired "World" plane size(${opt.width}x${opt.depth}) ${plane_size}`,
  );
  const world = {
    lookup: [] as Array<WorldNode>,
    bounds: Object.freeze({
      width: opt.width,
      height: opt.height ?? 20,
      depth: opt.depth,
    }),
    at(x: number, z: number): WorldNode | undefined {
      if (x < 0 || x >= this.bounds.width) return undefined;
      if (z < 0 || z >= this.bounds.depth) return undefined;
      if (lookup_done) return this.lookup[x + z * this.bounds.depth];
      let n: WorldNode | undefined = start;
      while (n && n.x != x && n.z != z) {
        if (n.x < x) {
          n = n.edges.right;
        } else if (n.x > x) {
          n = n.edges.left;
        } else if (n.z < z) {
          n = n.edges.backward;
        } else {
          n = n.edges.forward;
        }
      }
      n != null
        ? console.log(`No node found for (${x}, ${z})`)
        : console.log(`Node found at (${x}, ${z})`, n);
      return n;
    },
    get nodesCount(): number {
      return nodes_count;
    },
    cube(): { x: 0; y: 0; z: 0; width: number; height: number; depth: number } {
      return {
        x: 0,
        y: 0,
        z: 0,
        width: this.bounds.width,
        depth: this.bounds.depth,
        height: this.bounds.height,
      };
    },
    size(): { width: number; depth: number; height: number } {
      return Object.assign({}, this.bounds);
    },
  } as const;
  const start: WorldNode = {
    x: opt.x ?? 0,
    z: opt.z ?? 0,
    y: opt.y ?? 10,
    edges: {},
  };
  console.log(
    `Creating "World"(${world.bounds.width}, ${world.bounds.height}, ${world.bounds.depth})...`,
  );
  // @ts-ignore Trust me bro, if it's missing a runtime error is fine
  let nodeZero: WorldNode | undefined;
  {
    // Generate "world" nodes
    let closedSet = new ShiftableSet<WorldNode>().add(start);
    let openSet = new ShiftableSet<WorldNode>();
    let edges = addEdges(start, world, world.bounds);
    console.log(`Start node(${start.x}, ${start.z}) edges`);
    console.dir(Object.entries(edges), {
      depth: Infinity,
    });

    for (const edge of Object.values(edges)) {
      openSet.add(edge);
    }
    let node = openSet.shift();
    let i = 0;
    while (node) {
      i++;
      if (node.x == 0 && node.z == 0) {
        nodeZero = node;
      }
      if (node.x < 0 || node.z < 0 || node.y < 0) {
        console.log(node);
        throw new Error("Invalid node made");
      }
      if (closedSet.intersection(openSet).size != 0) {
        console.log("closedSet", [...closedSet.values()]);
        console.log("openSet", [...openSet.values()]);
        throw new Error("Sets are intersecting but that should never happen");
      }
      closedSet.add(node);
      edges = addEdges(node, world, world.bounds);
      for (const [side, edge] of Object.entries(edges)) {
        console.log(side, edge, closedSet.has(edge));
        if (closedSet.has(edge)) continue;
        openSet.add(edge);
      }
      node = openSet.shift();
    }

    nodes_count = closedSet.size;
    console.log([...closedSet.values()]);
    console.assert(
      closedSet.size == plane_size,
      `Expected the closed set to have the expected amount of nodes ${plane_size} but got ${closedSet.size}`,
    );
    console.assert(openSet.size == 0, "openSet should be empty at the end!");
  }

  console.log('"World" was created');

  // @ts-ignore nodeZero should be defined by now if not then we screwed up somehow
  console.assert(nodeZero != null, "Should have a node at (0, 0)");

  {
    // Fill lookup array
    console.log("Building lookup...");
    // @ts-ignore nodeZero should be defined by now if not then we screwed up somehow
    let rowN: WorldNode | undefined = nodeZero;
    for (let z = 0; z < world.bounds.depth; ++z) {
      for (let x = 0; x < world.bounds.width; ++x) {
        const node = world.at(x, z);
        if (!node)
          throw new Error(
            `There should be a node at position { .x = ${x} .z = ${z} }`,
          );
        world.lookup.push(node);
      }
    }
    lookup_done = true;
    console.log(
      "nodes_count vs lookup_length",
      nodes_count,
      world.lookup.length,
    );
    console.assert(nodes_count == world.lookup.length);
    console.assert(nodes_count >= plane_size);
  }

  return world satisfies World;
}
// const world = createWorldV1({
//   width: 2,
//   height: 2,
//   depth: 2,
// });

function createWorldV2(opt: WorldOptions) {
  const lookup: Array<WorldNode> = Array.from({
    length: opt.width * opt.depth,
  }).map(() => undefined) as any;
  const bounds: WorldBounds = {
    width: opt.width,
    height: opt.height ?? 20,
    depth: opt.depth,
  };
  const world = {
    lookup,
    bounds,
    at(x: number, z: number): WorldNode | undefined {
      if (x < 0 || x >= bounds.width) return undefined;
      if (z < 0 || z >= bounds.depth) return undefined;
      return lookup[x + z * bounds.depth];
    },
    get nodesCount(): number {
      return lookup.length;
    },
    cube(): { x: 0; y: 0; z: 0; width: number; height: number; depth: number } {
      return Object.assign({ x: 0, y: 0, z: 0 } as const, bounds);
    },
    size(): { width: number; depth: number; height: number } {
      return Object.assign({}, bounds);
    },
  } as const;
  const createNode = (x: number, y: number, z: number) => {
    return {
      x,
      z,
      y,
      edges: {},
    } as WorldNode;
  };
  for (let i = 0; i < lookup.length; ++i) {
    lookup[i] = createNode(
      i % bounds.width,
      Math.floor(bounds.height / 2),
      Math.floor(i / bounds.depth),
    );
  }
  const setNeighbors = (node: WorldNode, world: World) => {
    {
      let left = world.at(node.x - 1, node.z);
      if (left) {
        node.edges.left = left;
        left.edges.right = node;
      }
    }
    {
      let right = world.at(node.x + 1, node.z);
      if (right) {
        node.edges.right = right;
        right.edges.left = node;
      }
    }
    {
      let forward = world.at(node.x, node.z - 1);
      if (forward) {
        node.edges.forward = forward;
        forward.edges.backward = node;
      }
    }
    {
      let backward = world.at(node.x, node.z - 1);
      if (backward) {
        node.edges.backward = backward;
        backward.edges.forward = node;
      }
    }
  };
  const updateHeight = (node: WorldNode, initY: number) => {
    let offset = randInt(-2, 2);
    offset = offset == -2 ? -1 : offset == 2 ? 1 : 0;
    const y = clamp(initY + offset, 0, bounds.height);
    node.y = y;
  };
  for (let i = 0; i < lookup.length; ++i) {
    const node = lookup[i]!;
    setNeighbors(node, world);
    if (i == Math.floor(lookup.length / 2)) {
      // Don't update the y of the middle-most node
      continue;
    }
    let pre = world.at(node.x, node.z - 1);
    if (!pre) {
      pre = world.at(node.x - 1, node.z);
    }
    if (!pre) {
      updateHeight(node, node.y);
      continue;
    }
    updateHeight(node, pre.y);
  }
  return world;
}
// const world = createWorldV2({
//   width: 50,
//   depth: 10,
//   height: 40,
// });

function createWorldV3(opt: WorldOptions) {
  let nodes: Array<WorldNode> = [];
  const bounds: WorldBounds = {
    width: opt.width,
    depth: opt.depth,
    height: opt.height ?? 20,
  };
  const start = {
    x: opt.x ?? 0,
    z: opt.z ?? 0,
    y: opt.y ?? Math.floor(bounds.height / 2),
    edges: {},
  } as WorldNode;
  const world = {
    bounds,
    nodes,
    start,
    at(x: number, z: number) {
      if (x < 0 || x >= bounds.width) return undefined;
      if (z < 0 || z >= bounds.depth) return undefined;
      let node: WorldNode | undefined = start;
      let last_pos = [start.x, start.z];
      while (node && node.x != x && node.z != z) {
        if (node.x > x) {
          node = node.edges.left;
        } else if (node.x < x) {
          node = node.edges.right;
        }
        if (!node) break;
        else last_pos = [node.x, node.z];
        if (node.z > z) {
          node = node.edges.forward!;
        } else if (node.z > z) {
          node = node.edges.backward!;
        }
        if (node) last_pos = [node.x, node.z];
      }
      if (!node) {
        console.log(`Last known position: ${last_pos[0]}, ${last_pos[1]}`);
        throw new Error(
          `Failed to fetch node { .x = ${x}, .z = ${z} } from Start { .x = ${start.x}, .y = ${start.z}}`,
        );
      }
      return node;
    },
  } as const;

  const add_neighbors = (
    n: WorldNode,
    created: Set<WorldNode>,
  ): WorldNode["edges"] => {
    const { y, edges } = n;
    const getNewHeight = () => {
      const randi = randInt(-4, 4);
      if (-2 <= randi && randi <= 2) {
        return y + 0;
      }
      let offset = randi;
      if (offset < 0) offset += 2;
      else if (offset > 0) offset -= 2;
      const h = clamp(y + offset, 0, bounds.height - 1);
      if (Math.abs(h - y) > 2)
        console.warn(
          `Calculated a new y with a difference of ${Math.abs(h - y)} from randi(${randi}) offset(${offset})`,
        );
      return h;
    };
    const createNode = (x: number, z: number): WorldNode => {
      return {
        x,
        z,
        y: getNewHeight(),
        edges: {},
      };
    };

    if (!edges.left && n.x > 0) {
      let left: WorldNode | undefined = undefined;
      for (const other of created.values()) {
        if (other.x == n.x - 1 && other.z == n.z) {
          left = other;
          break;
        }
      }
      if (!left) {
        left = createNode(n.x - 1, n.z);
      }
      edges.left = left;
      left.edges.right = n;
    }
    if (!edges.right && n.x < bounds.width - 1) {
      let right: WorldNode | undefined = undefined;
      for (const other of created.values()) {
        if (other.x == n.x + 1 && other.z == n.z) {
          right = other;
          break;
        }
      }
      if (!right) {
        right = createNode(n.x + 1, n.z);
      }
      edges.right = right;
      right.edges.left = n;
    }
    if (!edges.forward && n.z > 0) {
      let forward: WorldNode | undefined = undefined;
      for (const other of created.values()) {
        if (other.x == n.x && other.z == n.z - 1) {
          forward = other;
          break;
        }
      }
      if (!forward) {
        forward = createNode(n.x, n.z - 1);
      }
      edges.forward = forward;
      forward.edges.backward = n;
    }
    if (!edges.backward && n.z < bounds.depth - 1) {
      let backward: WorldNode | undefined = undefined;
      for (const other of created.values()) {
        if (other.x == n.x && other.z == n.z + 1) {
          backward = other;
          break;
        }
      }
      if (!backward) {
        backward = createNode(n.x, n.z + 1);
      }
      edges.backward = backward;
      backward.edges.forward = n;
    }
    return edges;
  };

  const inverse_edge = (
    edge: keyof WorldNode["edges"],
  ): keyof WorldNode["edges"] => {
    switch (edge) {
      case "left":
        return "right";
      case "right":
        return "left";
      case "forward":
        return "backward";
      case "backward":
        return "forward";
      default:
        throw new Error(`Unsupported Edge: inverse_edge(${edge})`);
    }
  };

  // const edge_offset = (
  //   edge: keyof WorldNode["edges"],
  // ): { x: number; z: number } => {
  //   switch (edge) {
  //     case "left":
  //       return { x: -1, z: 0 };
  //     case "right":
  //       return { x: 1, z: 0 };
  //     case "forward":
  //       return { x: 0, z: -1 };
  //     case "backward":
  //       return { x: 0, z: 1 };
  //     default:
  //       throw new Error(`Unsupported Edge: edge_offset(${edge})`);
  //   }
  // };

  const connect_nodes = (
    a: WorldNode,
    b: WorldNode,
    e: keyof WorldNode["edges"],
  ): void => {
    if (a == b) return;
    if (!a.edges[e]) {
      a.edges[e] = b;
    }
    const ie = inverse_edge(e);
    if (!b.edges[ie]) {
      b.edges[ie] = a;
    }
  };

  {
    // Generate nodes
    // TODO: Maybe use arrays somehow
    const openSet = new ShiftableSet<WorldNode>();
    const closedSet = new ShiftableSet<WorldNode>();
    openSet.add(start);
    while (openSet.size > 0) {
      const node = openSet.shift()!;
      const created = closedSet.union(openSet);
      const edges = add_neighbors(node, created);

      for (const [edgeName, edgeNode] of Object.entries(edges)) {
        connect_nodes(
          node,
          edgeNode,
          edgeName as unknown as keyof WorldNode["edges"],
        );
        if (closedSet.has(edgeNode)) {
          continue;
        }
        openSet.add(edgeNode);
      }
      closedSet.add(node);
      nodes.push(node);
      if (closedSet.size > bounds.width * bounds.depth) {
        const created = closedSet.size;
        const expected = bounds.width * bounds.depth;
        throw new Error(
          `More nodes than needed have been created! Expected: ${expected} Got: ${created}`,
        );
      }
    }
    if (closedSet.size != bounds.width * bounds.depth) {
      const created = closedSet.size;
      const expected = bounds.width * bounds.depth;
      throw new Error(
        `Didn't create the expected amount of nodes: Expected(${expected}) Got(${created})`,
      );
    }
  }
  return world;
}
const SIZE = 10;
const world = createWorldV3({
  width: SIZE,
  depth: SIZE,
  height: SIZE,
  x: randInt(1, SIZE) - 1,
  y: randInt(1, SIZE) - 1,
  z: randInt(1, SIZE) - 1,
});
console.log(
  `Started at point (${world.start.x}, ${world.start.y}, ${world.start.z})`,
);

// console.log(world);

async function saveMapAsView() {
  // const symbols = ".,;+#".split("");
  // const symbols = "·:-=+*#%@".split("");
  const symbols = "·░▒▓█".split("");
  // const symbols = "░▒▓█".split("");
  let map: Array<string> = Array.from({ length: world.bounds.height }).map(
    () => {
      let s = "";
      for (let i = 0; i < world.bounds.width; ++i) {
        s += symbols[0];
      }
      return s;
    },
  );
  for (let z = world.bounds.depth - 1; z >= 0; --z) {
    for (let x = 0; x < world.bounds.width; ++x) {
      const { y } = world.at(x, z)!;
      let line = map[y];
      if (!line) {
        console.error(`Missing line for height: ${y}`);
        continue;
      }
      const symIdx = Math.floor(
        (1 - z / world.bounds.depth) * (symbols.length - 1),
      );
      console.assert(
        0 <= symIdx && symIdx < symbols.length,
        `DepthSymbolsIndexExceeded: Depth(${z}) ${symIdx} is not in range 0..${symbols.length}`,
      );
      const symbol = symbols[symIdx];
      line = line
        .split("")
        .map((c, i) => (i == x ? symbol : c))
        .join("");
      map[y] = line;
    }
  }
  console.log(`Saving map onto file system...`);
  const output_path = "test.map";
  const output = Bun.file(output_path);
  const writer = output.writer();

  writer.write(
    `\n-------\n< bounds >\n-------\nwidth: ${world.bounds.width}\ndepth: ${world.bounds.depth}\nheight: ${world.bounds.height}\n-------\n`,
  );

  writer.write(`< front >\n-------\n${map.join("\n")}\n`);

  map = Array.from({ length: world.bounds.depth }).map(() => {
    let s = "";
    for (let i = 0; i < world.bounds.width; ++i) {
      s += symbols[0];
    }
    return s;
  });
  for (let z = map.length - 1; z >= 0; --z) {
    for (let x = 0; x < world.bounds.width; ++x) {
      let { y } = world.at(x, z)!;
      let line = map[z];
      if (!line) {
        console.error("Missing line for depth: ${z}");
        continue;
      }
      const symIdx = Math.floor((y / world.bounds.height) * symbols.length);
      console.assert(
        0 <= symIdx && symIdx < symbols.length,
        `HeightSymbolsIndexExceeded: Height(${y}) ${symIdx} is not in range 0..${symbols.length}`,
      );
      const symbol = symbols[symIdx];
      line = line
        .split("")
        .map((v, i) => (i == x ? symbol : v))
        .join("");
      map[z] = line;
    }
  }

  writer.write(`\n-------\n< top >\n-------\n${map.join("\n")}\n`);
  writer.end();

  console.log(`Succesfully wrote to file: ${output_path}`);
}

async function saveMapAsBin() {
  const output_path = "test.mapbn";
  console.log("Saving map data into binary format...");
  const output = Bun.file(output_path, { type: "binary" });
  const writer = output.writer();
  const version = 0;
  const { width, depth, height } = world.bounds;
  writer.write(new Uint8ClampedArray([version, width, depth, height]));
  for (let z = 0; z < depth; ++z) {
    let data = new Uint8ClampedArray(width);
    for (let x = 0; x < data.length; ++x) {
      data[x] = world.at(x, z)!.y;
    }
    writer.write(data);
  }
  writer.write("\0");
  writer.end();
  console.log(`Saved map data onto ${output_path}`);
}

async function saveMapAsJSON() {
  console.log("Saving data as json...");
  const output_path = "test.map.json";
  const output = Bun.file(output_path);
  const writer = output.writer();
  writer.write("[\n");
  for (let z = 0; z < world.bounds.depth; ++z) {
    let s = "  [";
    for (let x = 0; x < world.bounds.width; ++x) {
      const { y } = world.at(x, z)!;
      if (x < world.bounds.width - 1) {
        s += `${y},`;
        continue;
      }
      s += String(y);
    }
    s += "]";
    if (z < world.bounds.depth - 1) {
      s += ",\n";
    } else {
      s += "\n";
    }
    writer.write(s);
  }
  writer.write("]");
  writer.end();
  console.log(`Saved map data onto ${output_path}`);
}

(async function main() {
  for (let z = 0; z < world.bounds.depth; ++z) {
    for (let x = 0; x < world.bounds.width; ++x) {
      const node = world.at(x, z);
      if (!node) {
        throw new Error(`World is missing node { .x = ${x}, .z = ${z}`);
      }
    }
  }
  await saveMapAsView();
  await saveMapAsBin();
  await saveMapAsJSON();
})();


import * as graphHelpers from '../../functions/callbacks/ui/graph/graph_registry_helpers.js';

const registry = new Map(); // tableId -> graph instance

export const graphRegistry = {
    // graphRegistry was designed for table graphs, but in this case we are gonig to use just graphs with
    // graphId as the indentifier inside the Map object.
    getGraph: (graphId) => graphHelpers.getGraph(registry, graphId),
    getGraphUnsafe: (graphId) => graphHelpers.getGraphUnsafe(registry, graphId),
    setGraph: (graphId, graph) => graphHelpers.setGraph(registry, graphId, graph),
    destroyGraph: (graphId) => graphHelpers.destroyGraph(registry, graphId),
    destroyAllGraphs: () => graphHelpers.destroyAllGraphs(registry)
};

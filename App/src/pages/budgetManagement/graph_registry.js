// graph_registry.js

import * as graphHelpers from '../../functions/callbacks/ui/graph/graph_registry_helpers.js';

const registry = new Map(); // tableId -> graph instance

export const graphRegistry = {
    getGraph: (tableId) => graphHelpers.getGraph(registry, tableId),
    getGraphUnsafe: (tableId) => graphHelpers.getGraphUnsafe(registry, tableId),
    setGraph: (tableId, graph) => graphHelpers.setGraph(registry, tableId, graph),
    destroyGraph: (tableId) => graphHelpers.destroyGraph(registry, tableId),
    destroyAllGraphs: () => graphHelpers.destroyAllGraphs(registry)
};

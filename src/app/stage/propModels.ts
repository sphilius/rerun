/**
 * Props swap (17 Dec): the Meshy toy props that stand in for code-built ones once they load. `height` is what
 * modelCopy fits the model to (base on the floor): the board camera to the code-built rig's height with its
 * tripod, the operator to the code-built figure's head, the Colossus's foam sword to the slab's length plus its
 * hilt. The board's backlot pieces (flatbed, fire escape) are in pieces.ts PIECE_MODELS.
 */
export const PROPS = {
  camera: { use: 'model:prop-studio-camera', height: 1.36 },
  operator: { use: 'model:prop-camera-operator', height: 1.22 },
  sword: { use: 'model:prop-foam-sword', height: 4.6 },
} as const;

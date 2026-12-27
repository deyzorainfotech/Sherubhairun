/**
 * Single pinned Three.js CDN module re-export (zero build tools required).
 * Paired with the importmap in index.html so addon internal imports resolve.
 */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

export { THREE, RoomEnvironment };

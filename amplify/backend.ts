import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { santaEngine } from './functions/santa-engine/resource';

defineBackend({
  auth,
  data,
  santaEngine,
});

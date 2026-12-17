import { defineFunction } from '@aws-amplify/backend';

export const santaEngine = defineFunction({
  name: 'santa-engine',
  entry: './handler.ts',
  timeoutSeconds: 15,
  // Co-locate with the data stack so allow.resource(santaEngine) + .handler(a.handler.function(santaEngine))
  // does not create a cross-stack CloudFormation circular dependency.
  resourceGroupName: 'data',
});

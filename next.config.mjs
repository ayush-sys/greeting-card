export default {
  devIndicators: false,
  agentRules: false,
  // The local photo handler is the only JSX route. Exclude it from production builds.
  pageExtensions:
    process.env.NODE_ENV === "development"
      ? ["tsx", "ts", "jsx"]
      : ["tsx", "ts"],
};

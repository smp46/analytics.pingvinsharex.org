module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/_static": "static" });
  eleventyConfig.addPassthroughCopy("src/_headers");

  return {
    dir: {
      input: "src",
      output: "dist",
      layouts: "_layouts",
      data: "_data",
      htmlTemplateEngine: "liquid",
    },
  };
};

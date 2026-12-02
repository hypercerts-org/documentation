export default {
  render: "ReleaseDate",
  selfClosing: true,
  inline: true,
  attributes: {
    date: { type: String, required: true, matches: /^\d{4}-\d{2}-\d{2}$/ },
  },
};

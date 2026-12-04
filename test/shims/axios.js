const instance = () => ({ interceptors: { request: { use() {} }, response: { use() {} } }, get: async () => ({ data: {} }), post: async () => ({ data: {} }), patch: async () => ({ data: {} }), put: async () => ({ data: {} }), delete: async () => ({ data: {} }) });
const axios = { create: instance, post: async () => ({ data: {} }) };
export default axios;

export const logError = (context, error) => {
    if (!__DEV__) return;

    const details = {};
    if (error?.response?.status) details.status = error.response.status;
    if (error?.code) details.code = error.code;
    if (!details.status && !details.code && error?.name) details.type = error.name;
    console.error(context, details);
};

export const logWarning = context => {
    if (__DEV__) console.warn(context);
};

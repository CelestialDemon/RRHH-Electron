import * as os from 'os';


/**
 * Function to get the user information of the current operating system user.
 * @returns {{ok: true, data: os.UserInfo<string>} | {ok: false, error: {message: String}}} standard format for the app for data return.
 * os.UserInfo<string>:
 * - username: string - The username of the current user.
 * - uid: number - The user ID of the current user.
 * - gid: number - The group ID of the current user.
 * - shell: string - The shell of the current user.
 * - homedir: string - The home directory of the current user.
 * -  
*/
export function getUserInfo() {
    // define the constant variable name
    const functionName = "getUserInfo";

    try{
        // get the user information using the os module
        const userInfo = os.userInfo();

        if (!userInfo || typeof userInfo !== "object") {
            return {ok: false, error: {message: `Error in ${functionName}: os.userInfo() returned invalid data.`}};
        }

        if (typeof userInfo.username !== "string" || userInfo.username.trim() === "") {
            return {ok: false, error: {message: `Error in ${functionName}: username is not available.`}};
        }

        return {ok: true, data: userInfo};
    }catch(err){
        return {ok: false, error: {message: `Error caught in ${functionName}: ${err?.message ?? "Unknown error."}`}};
    }; 
}; 

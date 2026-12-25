import {json} from "../../../lib/auth.js";
export const onRequestGet = ({data}) => json({email: data.email});

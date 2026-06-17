declare module "@maniac-tech/react-native-expo-read-sms" {
  export type SMSPermissionStatus = {
    hasReceiveSmsPermission: boolean;
    hasReadSmsPermission: boolean;
  };

  /**
   * Checks whether the app currently holds READ_SMS and RECEIVE_SMS permissions.
   */
  export function checkIfHasSMSPermission(): Promise<SMSPermissionStatus>;

  /**
   * Requests READ_SMS and RECEIVE_SMS permissions from the user.
   * Returns true if both were granted, false otherwise.
   */
  export function requestReadSMSPermission(): Promise<boolean>;

  /**
   * Starts listening for incoming SMS messages.
   * successCallback receives [originatingAddress, messageBody].
   * errorCallback receives an error string.
   */
  export function startReadSMS(
    successCallback: (originatingAddress: string, messageBody: string) => void,
    errorCallback: (error: string) => void
  ): void;
}

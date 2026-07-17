def get_uncommon_list_values(l1, l2):
    uncommon = [i for i in l1 if i not in l2]
    return uncommon 

def get_common_list_values(l1, l2):
    common = [i for i in l1 if i in l2]
    return common



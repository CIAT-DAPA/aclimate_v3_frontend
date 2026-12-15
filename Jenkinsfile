def remote = [:]

pipeline {

    agent any

    environment {
        user = credentials('lamaar_user')
        host = credentials('lamaar_host')
        name = credentials('lamaar_host')
        ssh_key = credentials('lamaar_key')
    }

    stages {
        stage('Ssh to connect Lamaar server') {
            steps {
                script {
                    // Set up remote SSH connection parameters
                    remote.allowAnyHosts = true
                    remote.identityFile = ssh_key
                    remote.user = user
                    remote.name = name
                    remote.host = host

                }
            }
        }
        stage('Update Code') {
            steps {
                script {
                    try {
                        sshCommand remote: remote, command: """
                            cd /var/www/docs/aclimate_v3_frontend_tz
                            git checkout aclimate_tanzania
                            git pull origin aclimate_tanzania
                        """
                    } catch (Exception e) {
                        echo "Git Pull Error: ${e.message}"
                        error("Failed to update code: ${e.message}")
                    }
                }
            }
        }
        stage('Download latest release') {
            steps {
                script {
                    sshCommand remote: remote, command: """
                        cd /var/www/docs/aclimate_v3_frontend_tz/src
                        source /home/lamardeployer/.miniforge3/etc/profile.d/conda.sh
                        conda activate bulletin-frontend
                        npm install
                        npm run build
                        cd /var/www/docs/aclimate_v3_frontend_tz
                        sudo systemctl stop aclimate_tanzania.service
                        sudo systemctl start aclimate_tanzania.service
                    """
                }
            }
        }
    }

    post {
        failure {
            script {
                echo 'fail :c'
            }
        }

        success {
            script {
                echo 'everything went very well!!'
            }
        }
    }

}
